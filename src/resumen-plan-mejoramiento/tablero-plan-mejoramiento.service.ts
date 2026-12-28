import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Connection } from 'mongoose';
import {
  AccionTablero,
  DatosTablero,
  PlanTablero,
} from './dto/tablero-plan-mejoramiento.dto';

export interface FiltrosTablero {
  vigencia_id?: number;
  plan_id?: string;
  estado_auditoria_id: number;
  tipo_soporte_id: number;
}

type Registro = Record<string, any>;

/** Las referencias pueden estar guardadas como texto u ObjectId: se buscan las dos formas. */
const enReferencias = (ids: string[]) => ({
  $in: [...ids, ...ids.map((id) => new Types.ObjectId(id))] as any[],
});

const texto = (id: unknown): string | null =>
  id === null || id === undefined ? null : String(id);

const idsUnicos = (registros: Registro[], campo: string): string[] => [
  ...new Set(
    registros
      .map((r) => texto(r[campo]))
      .filter((id): id is string => !!id && Types.ObjectId.isValid(id)),
  ),
];

/** Agrupa los registros por una referencia. */
const agrupar = (registros: Registro[], campo: string) => {
  const grupos = new Map<string, Registro[]>();
  for (const registro of registros) {
    const id = texto(registro[campo]);
    if (!id) continue;
    const grupo = grupos.get(id);
    if (grupo) grupo.push(registro);
    else grupos.set(id, [registro]);
  }
  return grupos;
};

/** El registro con la fecha más reciente; los que no tienen fecha van de últimos. */
const masReciente = (registros: Registro[] | undefined, campo: string) =>
  (registros ?? []).reduce<Registro | null>(
    (mejor, r) =>
      !mejor || new Date(r[campo] ?? 0) > new Date(mejor[campo] ?? 0)
        ? r
        : mejor,
    null,
  );

/**
 * Datos del Tablero de Control del Plan de Mejoramiento (#985): planes y acciones con sus
 * relaciones ya cruzadas, para que el MID los obtenga en una sola petición. No clasifica ni
 * aplica permisos: las reglas de negocio y el alcance por rol viven en el MID.
 *
 * Se consulta cada colección una vez por lista de ids y se cruza en memoria. Un `$lookup` que
 * convierta las referencias a texto no puede usar índices y recorrería la colección por cada fila.
 */
@Injectable()
export class TableroPlanMejoramientoService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async getDatos(filtros: FiltrosTablero): Promise<DatosTablero> {
    this.validar(filtros);
    const planes = filtros.plan_id
      ? await this.planPorId(filtros.plan_id)
      : await this.planesDeVigencia(filtros.vigencia_id, filtros);
    const planIds = planes.map((p) => p._id).filter((id): id is string => !!id);
    return { planes, acciones: await this.acciones(planIds, filtros) };
  }

  private validar(f: FiltrosTablero): void {
    const entero = (v?: number) => Number.isInteger(v) && v > 0;
    if (f.plan_id !== undefined) {
      if (!/^[a-f\d]{24}$/i.test(f.plan_id)) {
        throw new BadRequestException('plan_id no es un id válido');
      }
    } else if (!entero(f.vigencia_id)) {
      throw new BadRequestException('vigencia_id debe ser un entero positivo');
    }
    if (!entero(f.estado_auditoria_id) || !entero(f.tipo_soporte_id)) {
      throw new BadRequestException(
        'estado_auditoria_id y tipo_soporte_id deben ser enteros positivos',
      );
    }
  }

  private buscar(
    coleccion: string,
    filtro: Registro,
    campos: string[],
  ): Promise<Registro[]> {
    return this.connection
      .collection(coleccion)
      .find(filtro, {
        projection: Object.fromEntries(campos.map((c) => [c, 1])),
      })
      .toArray();
  }

  /** Consulta por referencia; sin ids no va a la base. */
  private async buscarPor(
    coleccion: string,
    campo: string,
    ids: string[],
    filtro: Registro,
    campos: string[],
  ): Promise<Registro[]> {
    if (!ids.length) return [];
    return this.buscar(coleccion, { [campo]: enReferencias(ids), ...filtro }, [
      campo,
      ...campos,
    ]);
  }

  // ── Planes ────────────────────────────────────────────────

  private readonly camposPlan = [
    'auditoria_id',
    'auditoria_externa_id',
    'vigencia_id',
    'tipo_evaluacion_id',
    'fuente',
    'estado_id',
    'fecha_apertura',
    'fecha_limite',
  ];

  private async planPorId(planId: string): Promise<PlanTablero[]> {
    const planes = await this.buscar(
      'plan_mejoramiento',
      { _id: new Types.ObjectId(planId), activo: true },
      this.camposPlan,
    );
    return this.armarPlanes(planes, [], []);
  }

  /**
   * Planes activos de la vigencia, más las auditorías que ya deberían tener plan y no lo tienen.
   * Un plan sin vigencia propia toma la de su auditoría.
   */
  private async planesDeVigencia(
    vigenciaId: number,
    filtros: FiltrosTablero,
  ): Promise<PlanTablero[]> {
    const [padres, externas] = await Promise.all([
      this.buscar(
        'auditoria_padre',
        { vigencia_id: vigenciaId, activo: true },
        ['_id'],
      ),
      this.buscar(
        'auditoria_externa',
        { vigencia_id: vigenciaId, activo: true },
        ['_id'],
      ),
    ]);
    const auditorias = await this.buscarPor(
      'auditoria',
      'auditoria_padre_id',
      idsUnicos(padres, '_id'),
      { activo: true, estado_id: filtros.estado_auditoria_id },
      [],
    );
    const auditoriaIds = idsUnicos(auditorias, '_id');
    const externaIds = idsUnicos(externas, '_id');

    // Los planes de estas auditorías se traen de cualquier vigencia: una auditoría cuyo plan
    // quedó en otra vigencia no está "sin plan".
    const [deVigencia, deAuditorias, deExternas] = await Promise.all([
      this.buscar(
        'plan_mejoramiento',
        { vigencia_id: vigenciaId, activo: true },
        this.camposPlan,
      ),
      this.buscarPor(
        'plan_mejoramiento',
        'auditoria_id',
        auditoriaIds,
        { activo: true },
        this.camposPlan,
      ),
      this.buscarPor(
        'plan_mejoramiento',
        'auditoria_externa_id',
        externaIds,
        { activo: true },
        this.camposPlan,
      ),
    ]);

    const conPlan = new Set([
      ...idsUnicos(deAuditorias, 'auditoria_id'),
      ...idsUnicos(deExternas, 'auditoria_externa_id'),
    ]);
    const sinVigencia = [...deAuditorias, ...deExternas].filter(
      (p) => p.vigencia_id == null,
    );
    const planes = await this.armarPlanes(
      [...deVigencia, ...sinVigencia],
      auditoriaIds.filter((id) => !conPlan.has(id)),
      externaIds.filter((id) => !conPlan.has(id)),
    );
    return planes.map((p) => ({
      ...p,
      vigencia_id: p.vigencia_id ?? vigenciaId,
    }));
  }

  /** Cruza los planes con su auditoría, auditores, estado e informe. */
  private async armarPlanes(
    planes: Registro[],
    internasSinPlan: string[],
    externasSinPlan: string[],
  ): Promise<PlanTablero[]> {
    const planIds = idsUnicos(planes, '_id');
    const auditoriaIds = [
      ...idsUnicos(planes, 'auditoria_id'),
      ...internasSinPlan,
    ];
    const externaIds = [
      ...idsUnicos(planes, 'auditoria_externa_id'),
      ...externasSinPlan,
    ];

    const [auditorias, externas, delPlan, deAuditoria, estados, informes] =
      await Promise.all([
        this.buscarPor('auditoria', '_id', auditoriaIds, {}, [
          'auditoria_padre_id',
          'consecutivo_no_auditoria',
          'estado_id',
        ]),
        this.buscarPor('auditoria_externa', '_id', externaIds, {}, [
          'codigo_entidad',
          'nombre_entidad',
          'nombre_auditoria',
          'dependencia_id',
          'fecha_creacion',
        ]),
        this.buscarPor(
          'plan_mejoramiento_auditor',
          'plan_mejoramiento_id',
          planIds,
          { activo: true },
          ['auditor_id', 'auditor_lider'],
        ),
        this.buscarPor(
          'auditoria_auditor',
          'auditoria_id',
          auditoriaIds,
          { activo: true, asignado: true },
          ['auditor_id'],
        ),
        this.buscarPor(
          'plan_mejoramiento_estado',
          'plan_mejoramiento_id',
          planIds,
          { activo: true, actual: true },
          ['fecha_ejecucion_estado'],
        ),
        this.buscarPor(
          'informe',
          'auditoria_id',
          auditoriaIds,
          { activo: true, fecha_aprobacion_informe: { $ne: null } },
          ['fecha_aprobacion_informe'],
        ),
      ]);
    const padres = await this.buscarPor(
      'auditoria_padre',
      '_id',
      idsUnicos(auditorias, 'auditoria_padre_id'),
      {},
      ['titulo', 'tipo_evaluacion_id', 'dependencia_id'],
    );

    const auditoriaPorId = new Map(auditorias.map((a) => [texto(a._id), a]));
    const externaPorId = new Map(externas.map((a) => [texto(a._id), a]));
    const padrePorId = new Map(padres.map((p) => [texto(p._id), p]));
    const auditoresPlan = agrupar(delPlan, 'plan_mejoramiento_id');
    const auditoresAuditoria = agrupar(deAuditoria, 'auditoria_id');
    const estadosPlan = agrupar(estados, 'plan_mejoramiento_id');
    const informesAuditoria = agrupar(informes, 'auditoria_id');

    const armar = (plan: Registro): PlanTablero => {
      const planId = texto(plan._id);
      const externaId = texto(plan.auditoria_externa_id);
      const auditoriaId = texto(plan.auditoria_id);
      const comun = {
        _id: planId,
        vigencia_id: plan.vigencia_id ?? null,
        estado_id: plan.estado_id ?? null,
        fuente: plan.fuente ?? null,
        fecha_apertura: plan.fecha_apertura ?? null,
        fecha_limite: plan.fecha_limite ?? null,
        fecha_estado:
          masReciente(estadosPlan.get(planId), 'fecha_ejecucion_estado')
            ?.fecha_ejecucion_estado ?? null,
        auditores: (auditoresPlan.get(planId) ?? []).map((a) => ({
          auditor_id: a.auditor_id,
          lider: a.auditor_lider === true,
        })),
      };

      if (externaId) {
        const externa = externaPorId.get(externaId);
        return {
          ...comun,
          origen: 'EXTERNA',
          auditoria_id: externaId,
          estado_auditoria_id: null,
          tipo_evaluacion_id: plan.tipo_evaluacion_id ?? null,
          codigo: externa?.codigo_entidad ?? '',
          nombre: externa?.nombre_auditoria ?? '',
          nombre_entidad: externa?.nombre_entidad ?? null,
          dependencia_ids: externa?.dependencia_id ?? [],
          fecha_aprobacion_informe: null,
          fecha_registro_externa: externa?.fecha_creacion ?? null,
          auditores_auditoria: [],
        };
      }

      const auditoria = auditoriaPorId.get(auditoriaId);
      const padre = padrePorId.get(texto(auditoria?.auditoria_padre_id));
      return {
        ...comun,
        origen: 'INTERNA',
        auditoria_id: auditoriaId,
        estado_auditoria_id: auditoria?.estado_id ?? null,
        tipo_evaluacion_id:
          padre?.tipo_evaluacion_id ?? plan.tipo_evaluacion_id ?? null,
        codigo: texto(auditoria?.consecutivo_no_auditoria) ?? '',
        nombre: padre?.titulo ?? '',
        nombre_entidad: null,
        dependencia_ids: padre?.dependencia_id ?? [],
        fecha_aprobacion_informe:
          masReciente(
            informesAuditoria.get(auditoriaId),
            'fecha_aprobacion_informe',
          )?.fecha_aprobacion_informe ?? null,
        fecha_registro_externa: null,
        auditores_auditoria: [
          ...new Set(
            (auditoresAuditoria.get(auditoriaId) ?? []).map(
              (a) => a.auditor_id as number,
            ),
          ),
        ],
      };
    };

    return [
      ...planes,
      ...internasSinPlan.map((id) => ({ auditoria_id: id })),
      ...externasSinPlan.map((id) => ({ auditoria_externa_id: id })),
    ].map(armar);
  }

  // ── Acciones ──────────────────────────────────────────────

  private async acciones(
    planIds: string[],
    filtros: FiltrosTablero,
  ): Promise<AccionTablero[]> {
    const acciones = await this.buscarPor(
      'accion_mejora',
      'plan_mejoramiento_id',
      planIds,
      { activo: true },
      [
        'no_accion',
        'descripcion',
        'tipo_id',
        'fecha_inicio',
        'fecha_fin',
        'estado_id',
        'en_revision',
      ],
    );
    const ids = idsUnicos(acciones, '_id');

    const [responsables, soportes, calificaciones] = await Promise.all([
      this.buscarPor(
        'responsable_accion',
        'accion_mejora_id',
        ids,
        { activo: true },
        ['dependencia_id', 'dependencia_lider'],
      ),
      this.buscarPor(
        'documento',
        'referencia_id',
        ids,
        { activo: true, tipo_id: filtros.tipo_soporte_id },
        ['fecha_creacion'],
      ),
      this.buscarPor(
        'calificacion_accion',
        'accion_mejora_id',
        ids,
        { actual: true, calificacion: { $ne: null } },
        ['calificacion', 'fecha_calificacion'],
      ),
    ]);
    const responsablesPorAccion = agrupar(responsables, 'accion_mejora_id');
    const soportesPorAccion = agrupar(soportes, 'referencia_id');
    const calificacionesPorAccion = agrupar(calificaciones, 'accion_mejora_id');

    return acciones.map((a) => {
      const id = texto(a._id);
      const soportesAccion = soportesPorAccion.get(id) ?? [];
      const vigente = masReciente(
        calificacionesPorAccion.get(id),
        'fecha_calificacion',
      );
      return {
        _id: id,
        plan_mejoramiento_id: texto(a.plan_mejoramiento_id),
        no_accion: a.no_accion ?? '',
        descripcion: a.descripcion ?? '',
        tipo_id: a.tipo_id ?? null,
        fecha_inicio: a.fecha_inicio ?? null,
        fecha_fin: a.fecha_fin ?? null,
        estado_id: a.estado_id ?? null,
        en_revision: a.en_revision === true,
        responsables: (responsablesPorAccion.get(id) ?? []).map((r) => ({
          dependencia_id: r.dependencia_id,
          lider: r.dependencia_lider === true,
        })),
        total_soportes: soportesAccion.length,
        fecha_ultimo_soporte:
          masReciente(soportesAccion, 'fecha_creacion')?.fecha_creacion ?? null,
        calificacion: vigente ? Number(vigente.calificacion) : null,
        fecha_calificacion: vigente?.fecha_calificacion ?? null,
      };
    });
  }
}
