import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { PlanMejoramientoEstado } from '../plan-mejoramiento-estado/schema/plan-mejoramiento-estado.schema';
import {
  OPERACIONES_BLOQUEO,
  PlanMejoramiento,
} from './schema/plan-mejoramiento.schema';
import {
  CamposFormulacionDto,
  ConfirmarDependenciaDto,
  LiberarBloqueoDto,
  RetirarConfirmacionesDto,
  TomarBloqueoDto,
  TransicionPlanDto,
} from './dto/plan-mejoramiento-control.dto';

const DURACION_BLOQUEO_SEGUNDOS = 300;
const DURACION_MINIMA_SEGUNDOS = 60;
const DURACION_MAXIMA_SEGUNDOS = 900;

export class DatosInvalidosError extends Error {}
export class NoEncontradoError extends Error {}

/** La condición de la operación no se cumplió: el controlador responde 409 con el detalle */
export class ConflictoPlanError extends Error {
  constructor(
    message: string,
    readonly detalle: Record<string, any> = {},
  ) {
    super(message);
  }
}

/** Turno sin el token: es lo único que se muestra de un turno ajeno */
export interface TurnoVisible {
  operacion: string;
  dependencia_id: number;
  usuario_id: number;
  fecha_expiracion: Date;
}

/**
 * Operaciones condicionadas del plan de mejoramiento (#979). Cada una es una sola actualización atómica
 * sobre el documento del plan: comprobar y escribir nunca van en pasos separados, así que dos solicitudes
 * simultáneas no pueden cumplir ambas la condición. Si la condición falla no se escribe nada y se lanza
 * ConflictoPlanError con el motivo.
 */
@Injectable()
export class PlanMejoramientoControlService {
  private readonly logger = new Logger(PlanMejoramientoControlService.name);

  constructor(
    @InjectModel(PlanMejoramiento.name)
    private readonly planModel: Model<PlanMejoramiento>,
    @InjectModel(PlanMejoramientoEstado.name)
    private readonly estadoModel: Model<PlanMejoramientoEstado>,
  ) {}

  /** La dependencia marca su check. Repetirlo no es un error. */
  async confirmar(id: string, dto: ConfirmarDependenciaDto) {
    this.validarId(id);
    const dependenciaId = this.entero(dto?.dependencia_id, 'dependencia_id');
    const usuarioId = this.entero(dto?.usuario_id, 'usuario_id');
    const estados = this.estados(dto?.estados_permitidos, 'estados_permitidos');
    const ahora = new Date();

    const plan = await this.planModel
      .findOneAndUpdate(
        {
          _id: id,
          estado_id: { $in: estados },
          ...this.turnoLibre(ahora),
          'confirmaciones.dependencia_id': { $ne: dependenciaId },
        },
        {
          $push: {
            confirmaciones: {
              dependencia_id: dependenciaId,
              usuario_id: usuarioId,
              usuario_rol: dto.usuario_rol,
              fecha: ahora,
            },
          },
          $set: { fecha_modificacion: ahora },
        },
        { new: true },
      )
      .lean()
      .exec();
    if (plan) return this.sinTurno(plan);

    const actual = await this.leerConTurno(id);
    const yaConfirmada = (actual.confirmaciones ?? []).some(
      (c) => c.dependencia_id === dependenciaId,
    );
    if (
      yaConfirmada &&
      estados.includes(actual.estado_id) &&
      !this.turnoVigente(actual, ahora)
    ) {
      return this.sinTurno(actual);
    }
    throw this.conflicto(actual, estados, ahora, 'confirmar');
  }

  /**
   * Quita el check de las dependencias indicadas. Es también la guarda de toda edición de acciones:
   * falla si el plan no está en un estado editable o si alguien tiene el turno.
   */
  async retirarConfirmaciones(id: string, dto: RetirarConfirmacionesDto) {
    this.validarId(id);
    const dependencias = this.enteros(
      dto?.dependencia_ids ?? [],
      'dependencia_ids',
    );
    const estados = this.estados(dto?.estados_permitidos, 'estados_permitidos');
    const ahora = new Date();

    const plan = await this.planModel
      .findOneAndUpdate(
        { _id: id, estado_id: { $in: estados }, ...this.turnoLibre(ahora) },
        {
          $pull: { confirmaciones: { dependencia_id: { $in: dependencias } } },
          $set: { fecha_modificacion: ahora },
        },
        { new: true },
      )
      .lean()
      .exec();
    if (plan) return this.sinTurno(plan);
    throw this.conflicto(await this.leerConTurno(id), estados, ahora, 'editar');
  }

  /** Cambia campos de la formulación (hoy, la fecha fin) solo si el plan es editable y está libre */
  async actualizarCamposFormulacion(id: string, dto: CamposFormulacionDto) {
    this.validarId(id);
    const estados = this.estados(dto?.estados_permitidos, 'estados_permitidos');
    if (dto?.fecha_fin === undefined) {
      throw new DatosInvalidosError('No hay campos para actualizar');
    }
    const fechaFin = dto.fecha_fin === null ? null : new Date(dto.fecha_fin);
    if (fechaFin && Number.isNaN(fechaFin.getTime())) {
      throw new DatosInvalidosError('fecha_fin no es una fecha válida');
    }
    const ahora = new Date();

    const plan = await this.planModel
      .findOneAndUpdate(
        { _id: id, estado_id: { $in: estados }, ...this.turnoLibre(ahora) },
        { $set: { fecha_fin: fechaFin, fecha_modificacion: ahora } },
        { new: true },
      )
      .lean()
      .exec();
    if (plan) return this.sinTurno(plan);
    throw this.conflicto(await this.leerConTurno(id), estados, ahora, 'editar');
  }

  /** Entrega el turno si está libre o vencido. Devuelve el token: solo lo conoce quien lo obtiene. */
  async tomarBloqueo(id: string, dto: TomarBloqueoDto) {
    this.validarId(id);
    if (!OPERACIONES_BLOQUEO.includes(dto?.operacion)) {
      throw new DatosInvalidosError(
        `operacion debe ser ${OPERACIONES_BLOQUEO.join(' o ')}`,
      );
    }
    const dependenciaId = this.entero(dto.dependencia_id, 'dependencia_id');
    const usuarioId = this.entero(dto.usuario_id, 'usuario_id');
    const estados = this.estados(dto.estados_permitidos, 'estados_permitidos');
    const requeridas =
      dto.dependencias_requeridas === undefined
        ? null
        : this.enteros(dto.dependencias_requeridas, 'dependencias_requeridas');
    // $all con una lista vacía no encuentra ningún documento: se rechaza antes
    if (requeridas && requeridas.length === 0) {
      throw new DatosInvalidosError(
        'dependencias_requeridas no puede estar vacía',
      );
    }
    const duracion = this.duracion(dto.duracion_segundos);
    const ahora = new Date();
    const turno = {
      operacion: dto.operacion,
      dependencia_id: dependenciaId,
      usuario_id: usuarioId,
      token: randomUUID(),
      fecha_expiracion: new Date(ahora.getTime() + duracion * 1000),
    };

    const plan = await this.planModel
      .findOneAndUpdate(
        {
          _id: id,
          estado_id: { $in: estados },
          ...this.turnoLibre(ahora),
          ...(requeridas && {
            'confirmaciones.dependencia_id': { $all: requeridas },
          }),
        },
        { $set: { bloqueo: turno } },
        { new: true },
      )
      .lean()
      .exec();
    if (plan) return { ...turno, plan: this.sinTurno(plan) };

    const actual = await this.leerConTurno(id);
    if (
      requeridas &&
      estados.includes(actual.estado_id) &&
      !this.turnoVigente(actual, ahora)
    ) {
      const confirmadas = new Set(
        (actual.confirmaciones ?? []).map((c) => c.dependencia_id),
      );
      throw new ConflictoPlanError(
        'Faltan dependencias por confirmar sus acciones',
        {
          motivo: 'confirmaciones',
          faltantes: requeridas.filter((d) => !confirmadas.has(d)),
        },
      );
    }
    throw this.conflicto(actual, estados, ahora, 'tomar el turno');
  }

  /** Turno vigente sin el token, o null si está libre o vencido */
  async consultarBloqueo(id: string): Promise<TurnoVisible | null> {
    this.validarId(id);
    const plan = await this.leerConTurno(id);
    return this.turnoVigente(plan, new Date())
      ? this.turnoVisible(plan.bloqueo)
      : null;
  }

  /**
   * Indica si el token es el del turno guardado (aunque haya vencido, mientras nadie lo haya tomado) y
   * para qué operación y dependencia se entregó. No revela el token.
   */
  async verificarTitular(id: string, dto: LiberarBloqueoDto) {
    this.validarId(id);
    const token = this.texto(dto?.token, 'token');
    const plan = await this.leerConTurno(id);
    const bloqueo = plan.bloqueo;
    if (!bloqueo || bloqueo.token !== token) return { es_titular: false };
    return {
      es_titular: true,
      vigente: this.turnoVigente(plan, new Date()),
      ...this.turnoVisible(bloqueo),
    };
  }

  /** Libera el turno solo si el token coincide. Liberar un turno ajeno o ya liberado no hace nada. */
  async liberarBloqueo(id: string, dto: LiberarBloqueoDto) {
    this.validarId(id);
    const token = this.texto(dto?.token, 'token');
    const resultado = await this.planModel
      .updateOne(
        { _id: id, 'bloqueo.token': token },
        { $set: { bloqueo: null } },
      )
      .exec();
    return { liberado: resultado.modifiedCount === 1 };
  }

  /**
   * Cambia el estado solo si el plan está en uno de los estados de origen y se cumple la condición del
   * turno. En la misma operación puede liberar el turno y quitar checks. Después registra el historial.
   */
  async transicion(id: string, dto: TransicionPlanDto) {
    this.validarId(id);
    const origen = this.estados(dto?.estados_origen, 'estados_origen');
    const destino = this.entero(dto?.estado_destino, 'estado_destino');
    const usuarioId = this.entero(
      dto?.historial?.usuario_id,
      'historial.usuario_id',
    );
    const retirar =
      dto.retirar_confirmaciones === undefined
        ? null
        : this.enteros(dto.retirar_confirmaciones, 'retirar_confirmaciones');
    if (dto.vaciar_confirmaciones && retirar) {
      throw new DatosInvalidosError(
        'Use vaciar_confirmaciones o retirar_confirmaciones, no ambos',
      );
    }
    const token =
      dto.token === undefined ? null : this.texto(dto.token, 'token');
    const ahora = new Date();

    const filtro: Record<string, any> = { _id: id, estado_id: { $in: origen } };
    if (token) filtro['bloqueo.token'] = token;
    else if (dto.exigir_bloqueo_libre)
      Object.assign(filtro, this.turnoLibre(ahora));

    const set: Record<string, any> = {
      estado_id: destino,
      fecha_modificacion: ahora,
    };
    if (dto.liberar_bloqueo || token) set.bloqueo = null;
    if (dto.vaciar_confirmaciones) set.confirmaciones = [];
    const actualizacion: Record<string, any> = { $set: set };
    if (retirar) {
      actualizacion.$pull = {
        confirmaciones: { dependencia_id: { $in: retirar } },
      };
    }

    const plan = await this.planModel
      .findOneAndUpdate(filtro, actualizacion, { new: true })
      .lean()
      .exec();
    if (!plan) {
      const actual = await this.leerConTurno(id);
      if (token && origen.includes(actual.estado_id)) {
        throw new ConflictoPlanError('El turno ya no le pertenece', {
          motivo: 'turno',
          turno: this.turnoVigente(actual, ahora)
            ? this.turnoVisible(actual.bloqueo)
            : null,
        });
      }
      throw this.conflicto(
        actual,
        origen,
        ahora,
        'cambiar el estado',
        !dto.exigir_bloqueo_libre,
      );
    }

    // Solo quien logró cambiar el estado escribe el historial. Si falla, el estado ya cambió: se informa.
    let historialRegistrado = true;
    try {
      await this.estadoModel.updateMany(
        { plan_mejoramiento_id: plan._id, actual: true },
        { $set: { actual: false } },
      );
      await this.estadoModel.create({
        plan_mejoramiento_id: plan._id,
        usuario_id: usuarioId,
        usuario_rol: dto.historial.usuario_rol,
        observacion: dto.historial.observacion,
        estado_id: destino,
        actual: true,
        activo: true,
        fecha_ejecucion_estado: ahora,
      });
    } catch (error) {
      historialRegistrado = false;
      this.logger.error(
        `No se registró el historial del plan ${id}: ${error?.message}`,
      );
    }
    return {
      plan: this.sinTurno(plan),
      historial_registrado: historialRegistrado,
    };
  }

  // ─── Condiciones y diagnóstico ───────────────────────────────────────────────

  private turnoLibre(ahora: Date) {
    return {
      $or: [{ bloqueo: null }, { 'bloqueo.fecha_expiracion': { $lte: ahora } }],
    };
  }

  private turnoVigente(plan: any, ahora: Date): boolean {
    const vence = plan?.bloqueo?.fecha_expiracion;
    return !!vence && new Date(vence).getTime() > ahora.getTime();
  }

  private turnoVisible(bloqueo: any): TurnoVisible {
    return {
      operacion: bloqueo.operacion,
      dependencia_id: bloqueo.dependencia_id,
      usuario_id: bloqueo.usuario_id,
      fecha_expiracion: bloqueo.fecha_expiracion,
    };
  }

  private async leerConTurno(id: string): Promise<any> {
    const plan = await this.planModel
      .findById(id)
      .select('+bloqueo')
      .lean()
      .exec();
    if (!plan)
      throw new NoEncontradoError(`Plan de mejoramiento ${id} no existe`);
    return plan;
  }

  private sinTurno<T>(plan: T): T {
    const copia: any = { ...plan };
    delete copia.bloqueo;
    return copia;
  }

  /** Explica por qué la condición no se cumplió; se lee después del intento fallido */
  private conflicto(
    plan: any,
    estados: number[],
    ahora: Date,
    accion: string,
    ignorarTurno = false,
  ): ConflictoPlanError {
    if (!estados.includes(plan.estado_id)) {
      return new ConflictoPlanError(
        `El plan no está en un estado que permita ${accion}`,
        {
          motivo: 'estado',
          estado_id: plan.estado_id,
        },
      );
    }
    if (!ignorarTurno && this.turnoVigente(plan, ahora)) {
      return new ConflictoPlanError(
        'Otra dependencia tiene el turno del plan',
        {
          motivo: 'turno',
          turno: this.turnoVisible(plan.bloqueo),
        },
      );
    }
    // El plan cambió entre el intento y la lectura: quien llame puede reintentar
    return new ConflictoPlanError(
      'El plan cambió mientras se procesaba la solicitud',
      {
        motivo: 'concurrencia',
      },
    );
  }

  // ─── Validación de datos ─────────────────────────────────────────────────────

  private validarId(id: string) {
    if (!Types.ObjectId.isValid(id ?? '')) {
      throw new DatosInvalidosError(
        'El id del plan de mejoramiento no es válido',
      );
    }
  }

  private entero(valor: any, campo: string): number {
    const numero = Number(valor);
    if (valor === null || valor === '' || !Number.isInteger(numero)) {
      throw new DatosInvalidosError(`${campo} debe ser un número entero`);
    }
    return numero;
  }

  private enteros(valores: any, campo: string): number[] {
    if (!Array.isArray(valores))
      throw new DatosInvalidosError(`${campo} debe ser una lista`);
    return [...new Set(valores.map((v) => this.entero(v, campo)))];
  }

  private estados(valores: any, campo: string): number[] {
    const estados = this.enteros(valores, campo);
    if (!estados.length)
      throw new DatosInvalidosError(`${campo} no puede estar vacío`);
    return estados;
  }

  private texto(valor: any, campo: string): string {
    if (typeof valor !== 'string' || !valor.trim()) {
      throw new DatosInvalidosError(`${campo} es obligatorio`);
    }
    return valor;
  }

  private duracion(valor: any): number {
    if (valor === undefined || valor === null) return DURACION_BLOQUEO_SEGUNDOS;
    const segundos = this.entero(valor, 'duracion_segundos');
    if (
      segundos < DURACION_MINIMA_SEGUNDOS ||
      segundos > DURACION_MAXIMA_SEGUNDOS
    ) {
      throw new DatosInvalidosError(
        `duracion_segundos debe estar entre ${DURACION_MINIMA_SEGUNDOS} y ${DURACION_MAXIMA_SEGUNDOS}`,
      );
    }
    return segundos;
  }
}
