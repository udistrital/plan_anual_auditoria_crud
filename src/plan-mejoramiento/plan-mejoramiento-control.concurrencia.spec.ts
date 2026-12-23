import { Test, TestingModule } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Model, Types } from 'mongoose';
import {
  PlanMejoramiento,
  PlanMejoramientoSchema,
} from './schema/plan-mejoramiento.schema';
import {
  PlanMejoramientoEstado,
  PlanMejoramientoEstadoSchema,
} from '../plan-mejoramiento-estado/schema/plan-mejoramiento-estado.schema';
import {
  Documento,
  DocumentoSchema,
} from '../documento/schemas/documento.schema';
import { DocumentoService } from '../documento/documento.service';
import {
  ConflictoPlanError,
  PlanMejoramientoControlService,
} from './plan-mejoramiento-control.service';
import { PlanMejoramientoService } from './plan-mejoramiento.service';

/*
 * Concurrencia del turno y de las firmas (#979) contra un MongoDB real en memoria: la garantía que se
 * prueba es de la base de datos (atomicidad por documento), así que un mock no serviría.
 */

const FORMULACION = 7082;
const DEVUELTO = 7085;
const EN_FIRMA = -1;
const REVISION = 7083;
const EDITABLES = [FORMULACION, DEVUELTO];
const SOLICITUDES_SIMULTANEAS = 50;
const REPETICIONES = 100;

jest.setTimeout(120_000);

describe('PlanMejoramientoControlService (MongoDB real, solicitudes simultáneas)', () => {
  let mongo: MongoMemoryServer;
  let modulo: TestingModule;
  let control: PlanMejoramientoControlService;
  let planes: PlanMejoramientoService;
  let documentos: DocumentoService;
  let planModel: Model<PlanMejoramiento>;
  let estadoModel: Model<PlanMejoramientoEstado>;
  let documentoModel: Model<Documento>;

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    modulo = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(mongo.getUri()),
        MongooseModule.forFeature([
          { name: PlanMejoramiento.name, schema: PlanMejoramientoSchema },
          {
            name: PlanMejoramientoEstado.name,
            schema: PlanMejoramientoEstadoSchema,
          },
          { name: Documento.name, schema: DocumentoSchema },
        ]),
      ],
      providers: [
        PlanMejoramientoControlService,
        PlanMejoramientoService,
        DocumentoService,
      ],
    }).compile();
    control = modulo.get(PlanMejoramientoControlService);
    planes = modulo.get(PlanMejoramientoService);
    documentos = modulo.get(DocumentoService);
    planModel = modulo.get(getModelToken(PlanMejoramiento.name));
    estadoModel = modulo.get(getModelToken(PlanMejoramientoEstado.name));
    documentoModel = modulo.get(getModelToken(Documento.name));
  });

  afterAll(async () => {
    await modulo?.close();
    await mongo?.stop();
  });

  const crearPlan = async (datos: Record<string, any> = {}) =>
    String(
      (
        await planModel.create({
          estado_id: FORMULACION,
          activo: true,
          confirmaciones: [],
          ...datos,
        })
      )._id,
    );

  const confirmados = (...dependencias: number[]) =>
    dependencias.map((d) => ({
      dependencia_id: d,
      usuario_id: d * 10,
      fecha: new Date(),
    }));

  /** Ejecuta todas las promesas a la vez y separa éxitos de conflictos */
  const simultaneas = async <T>(operaciones: (() => Promise<T>)[]) => {
    const resultados = await Promise.allSettled(operaciones.map((op) => op()));
    const exitos = resultados.filter(
      (r) => r.status === 'fulfilled',
    ) as PromiseFulfilledResult<T>[];
    const fallos = resultados.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    for (const fallo of fallos) {
      if (!(fallo.reason instanceof ConflictoPlanError)) throw fallo.reason;
    }
    return { exitos: exitos.map((e) => e.value), conflictos: fallos.length };
  };

  const tomarFirma = (planId: string, dependenciaId: number) =>
    control.tomarBloqueo(planId, {
      operacion: 'FIRMAR',
      dependencia_id: dependenciaId,
      usuario_id: dependenciaId * 10,
      estados_permitidos: [EN_FIRMA],
    });

  it(`de ${SOLICITUDES_SIMULTANEAS} solicitudes simultáneas de turno, solo una lo obtiene (${REPETICIONES} veces)`, async () => {
    for (let i = 0; i < REPETICIONES; i++) {
      const planId = await crearPlan({ estado_id: EN_FIRMA });
      const { exitos, conflictos } = await simultaneas(
        Array.from(
          { length: SOLICITUDES_SIMULTANEAS },
          (_, d) => () => tomarFirma(planId, d + 1),
        ),
      );
      expect(exitos).toHaveLength(1);
      expect(conflictos).toBe(SOLICITUDES_SIMULTANEAS - 1);

      // El turno guardado es exactamente el que se entregó
      const guardado: any = await planModel
        .findById(planId)
        .select('+bloqueo')
        .lean();
      expect(guardado.bloqueo.token).toBe(exitos[0].token);
    }
  });

  it('el rechazo informa quién tiene el turno, sin el token', async () => {
    const planId = await crearPlan({ estado_id: EN_FIRMA });
    await tomarFirma(planId, 1);
    await expect(tomarFirma(planId, 2)).rejects.toMatchObject({
      detalle: {
        motivo: 'turno',
        turno: { dependencia_id: 1, operacion: 'FIRMAR' },
      },
    });
    const visible: any = await control.consultarBloqueo(planId);
    expect(visible.dependencia_id).toBe(1);
    expect(visible.token).toBeUndefined();
  });

  it('un turno vencido se puede volver a tomar, y el token viejo ya no libera ni cambia el estado', async () => {
    const planId = await crearPlan({ estado_id: EN_FIRMA });
    const viejo = await tomarFirma(planId, 1);
    await planModel.updateOne(
      { _id: planId },
      { $set: { 'bloqueo.fecha_expiracion': new Date(Date.now() - 1000) } },
    );

    const nuevo = await tomarFirma(planId, 2);
    expect(nuevo.token).not.toBe(viejo.token);
    expect(
      await control.verificarTitular(planId, { token: viejo.token }),
    ).toEqual({ es_titular: false });
    expect(
      await control.verificarTitular(planId, { token: nuevo.token }),
    ).toMatchObject({
      es_titular: true,
      vigente: true,
      dependencia_id: 2,
      operacion: 'FIRMAR',
    });
    expect(
      await control.liberarBloqueo(planId, { token: viejo.token }),
    ).toEqual({ liberado: false });
    await expect(
      control.transicion(planId, {
        estados_origen: [EN_FIRMA],
        estado_destino: REVISION,
        token: viejo.token,
        historial: { usuario_id: 10 },
      }),
    ).rejects.toBeInstanceOf(ConflictoPlanError);
    expect(
      await control.liberarBloqueo(planId, { token: nuevo.token }),
    ).toEqual({ liberado: true });
    expect(await control.consultarBloqueo(planId)).toBeNull();
  });

  it('con los últimos checks simultáneos, solo una solicitud obtiene el turno para generar', async () => {
    for (let i = 0; i < 30; i++) {
      const planId = await crearPlan({ confirmaciones: confirmados(1) });
      const requeridas = [1, 2, 3];
      // Las dependencias 2 y 3 confirman a la vez y cada una intenta generar el documento
      const { exitos } = await simultaneas(
        [2, 3].map((d) => async () => {
          await control.confirmar(planId, {
            dependencia_id: d,
            usuario_id: d * 10,
            estados_permitidos: EDITABLES,
          });
          return control.tomarBloqueo(planId, {
            operacion: 'GENERAR',
            dependencia_id: d,
            usuario_id: d * 10,
            estados_permitidos: EDITABLES,
            dependencias_requeridas: requeridas,
          });
        }),
      );
      expect(exitos).toHaveLength(1);
      const plan: any = await planModel.findById(planId).lean();
      expect(plan.confirmaciones.map((c) => c.dependencia_id).sort()).toEqual(
        requeridas,
      );
    }
  });

  it('auditorías externas: con los últimos checks simultáneos, solo una solicitud obtiene el turno para enviar', async () => {
    for (let i = 0; i < 30; i++) {
      const planId = await crearPlan({ confirmaciones: confirmados(1) });
      const { exitos } = await simultaneas(
        [2, 3].map((d) => async () => {
          await control.confirmar(planId, {
            dependencia_id: d,
            usuario_id: d * 10,
            estados_permitidos: EDITABLES,
          });
          return control.tomarBloqueo(planId, {
            operacion: 'ENVIAR',
            dependencia_id: d,
            usuario_id: d * 10,
            estados_permitidos: EDITABLES,
            dependencias_requeridas: [1, 2, 3],
          });
        }),
      );
      expect(exitos).toHaveLength(1);
      expect(exitos[0].operacion).toBe('ENVIAR');
    }
  });

  it('una edición y la generación nunca tienen éxito las dos', async () => {
    let gano = { edicion: 0, generacion: 0 };
    for (let i = 0; i < REPETICIONES; i++) {
      const planId = await crearPlan({ confirmaciones: confirmados(1, 2) });
      const resultados = await Promise.allSettled([
        control.retirarConfirmaciones(planId, {
          dependencia_ids: [2],
          estados_permitidos: EDITABLES,
        }),
        control.tomarBloqueo(planId, {
          operacion: 'GENERAR',
          dependencia_id: 1,
          usuario_id: 10,
          estados_permitidos: EDITABLES,
          dependencias_requeridas: [1, 2],
        }),
      ]);
      const [edicion, generacion] = resultados.map(
        (r) => r.status === 'fulfilled',
      );
      expect(edicion && generacion).toBe(false);
      expect(edicion || generacion).toBe(true);
      gano = {
        edicion: gano.edicion + Number(edicion),
        generacion: gano.generacion + Number(generacion),
      };
    }
    expect(gano.edicion + gano.generacion).toBe(REPETICIONES);
  });

  it('confirmar dos veces no duplica el check y no se confirma con el turno tomado', async () => {
    const planId = await crearPlan();
    const datos = {
      dependencia_id: 5,
      usuario_id: 50,
      estados_permitidos: EDITABLES,
    };
    await simultaneas([
      () => control.confirmar(planId, datos),
      () => control.confirmar(planId, datos),
    ]);
    const plan: any = await planModel.findById(planId).lean();
    expect(plan.confirmaciones).toHaveLength(1);

    await control.tomarBloqueo(planId, {
      operacion: 'GENERAR',
      dependencia_id: 5,
      usuario_id: 50,
      estados_permitidos: EDITABLES,
      dependencias_requeridas: [5],
    });
    await expect(
      control.confirmar(planId, {
        dependencia_id: 6,
        usuario_id: 60,
        estados_permitidos: EDITABLES,
      }),
    ).rejects.toMatchObject({ detalle: { motivo: 'turno' } });
  });

  it('la generación exige todos los checks requeridos e informa cuáles faltan', async () => {
    const planId = await crearPlan({ confirmaciones: confirmados(1) });
    await expect(
      control.tomarBloqueo(planId, {
        operacion: 'GENERAR',
        dependencia_id: 1,
        usuario_id: 10,
        estados_permitidos: EDITABLES,
        dependencias_requeridas: [1, 2, 3],
      }),
    ).rejects.toMatchObject({
      detalle: { motivo: 'confirmaciones', faltantes: [2, 3] },
    });
  });

  it('reabrir y tomar el turno a la vez: nunca tienen éxito los dos', async () => {
    for (let i = 0; i < REPETICIONES; i++) {
      const planId = await crearPlan({
        estado_id: EN_FIRMA,
        confirmaciones: confirmados(1, 2),
      });
      const resultados = await Promise.allSettled([
        control.transicion(planId, {
          estados_origen: [EN_FIRMA],
          estado_destino: FORMULACION,
          exigir_bloqueo_libre: true,
          retirar_confirmaciones: [2],
          historial: { usuario_id: 20, observacion: 'Ajuste de la acción 2' },
        }),
        tomarFirma(planId, 1),
      ]);
      const [reapertura, turno] = resultados.map(
        (r) => r.status === 'fulfilled',
      );
      expect(reapertura && turno).toBe(false);
      expect(reapertura || turno).toBe(true);
      if (reapertura) {
        const plan: any = await planModel.findById(planId).lean();
        // Solo la dependencia que reabrió pierde su check
        expect(plan.confirmaciones.map((c) => c.dependencia_id)).toEqual([1]);
      }
    }
  });

  it('dos cierres simultáneos de firma con el mismo token cambian el estado y escriben el historial una sola vez', async () => {
    for (let i = 0; i < 20; i++) {
      const planId = await crearPlan({ estado_id: EN_FIRMA });
      const { token } = await tomarFirma(planId, 1);
      const cerrar = () =>
        control.transicion(planId, {
          estados_origen: [EN_FIRMA],
          estado_destino: REVISION,
          token,
          historial: {
            usuario_id: 10,
            observacion: 'Firmado por todas las dependencias',
          },
        });
      const { exitos } = await simultaneas([cerrar, cerrar, cerrar]);
      expect(exitos).toHaveLength(1);
      const historial = await estadoModel
        .find({ plan_mejoramiento_id: new Types.ObjectId(planId) })
        .lean();
      expect(historial).toHaveLength(1);
      expect(historial[0]).toMatchObject({ estado_id: REVISION, actual: true });
      const plan: any = await planModel
        .findById(planId)
        .select('+bloqueo')
        .lean();
      expect(plan.bloqueo).toBeNull();
    }
  });

  it('la devolución vacía los checks y libera el turno en la misma operación', async () => {
    const planId = await crearPlan({
      estado_id: REVISION,
      confirmaciones: confirmados(1, 2),
    });
    const { plan } = await control.transicion(planId, {
      estados_origen: [REVISION],
      estado_destino: DEVUELTO,
      vaciar_confirmaciones: true,
      liberar_bloqueo: true,
      historial: { usuario_id: 99, observacion: 'Ajustar acciones' },
    });
    expect((plan as any).confirmaciones).toEqual([]);
    expect((plan as any).estado_id).toBe(DEVUELTO);
  });

  describe('firmas sobre el documento', () => {
    const crearDocumento = async () =>
      String(
        (
          await documentoModel.create({
            referencia_id: await crearPlan(),
            referencia_tipo: 'Auditoria',
            nuxeo_id: 1,
            nuxeo_enlace: 'pdf-0',
            tipo_id: 7169,
            metadatos: { firmas: [] },
            activo: true,
            fecha_creacion: new Date(),
          })
        )._id,
      );

    const firmar = (
      documentoId: string,
      base: string,
      dependenciaId: number,
      enlace: string,
    ) =>
      documentos.guardarFirma(documentoId, {
        nuxeo_enlace_base: base,
        nuxeo_id: dependenciaId,
        nuxeo_enlace: enlace,
        firma: {
          dependencia_id: dependenciaId,
          usuario_id: dependenciaId * 10,
          nombre: `Jefe ${dependenciaId}`,
        },
      });

    it('cinco firmas simultáneas sobre el mismo PDF: se guarda una y las demás se rechazan', async () => {
      for (let i = 0; i < 30; i++) {
        const documentoId = await crearDocumento();
        const resultados = await Promise.allSettled(
          [1, 2, 3, 4, 5]
            .map(
              (d) => () => firmar(documentoId, 'pdf-0', d, `pdf-firmado-${d}`),
            )
            .map((op) => op()),
        );
        const guardadas = resultados.filter((r) => r.status === 'fulfilled');
        expect(guardadas).toHaveLength(1);
        for (const r of resultados.filter(
          (x) => x.status === 'rejected',
        ) as PromiseRejectedResult[]) {
          expect(r.reason.motivo).toBe('documento_cambio');
        }
      }
    });

    it('con cinco jefes reintentando a la vez, el PDF final tiene las cinco firmas sin repetir', async () => {
      for (let i = 0; i < 20; i++) {
        const documentoId = await crearDocumento();
        // Cada jefe toma el PDF vigente, "firma" y reintenta si otro guardó primero
        const jefe = async (dependenciaId: number) => {
          for (let intento = 0; intento < 50; intento++) {
            const vigente: any = await documentoModel
              .findById(documentoId)
              .lean();
            try {
              return await firmar(
                documentoId,
                vigente.nuxeo_enlace,
                dependenciaId,
                `${vigente.nuxeo_enlace}+${dependenciaId}`,
              );
            } catch (error) {
              if (error.motivo !== 'documento_cambio') throw error;
            }
          }
          throw new Error(`La dependencia ${dependenciaId} no pudo firmar`);
        };
        await Promise.all([1, 2, 3, 4, 5].map(jefe));

        const final: any = await documentoModel.findById(documentoId).lean();
        const dependencias = final.metadatos.firmas.map(
          (f) => f.dependencia_id,
        );
        expect([...dependencias].sort()).toEqual([1, 2, 3, 4, 5]);
        // El PDF vigente es la cadena de las cinco firmas, en el orden en que se guardaron
        expect(final.nuxeo_enlace).toBe(['pdf-0', ...dependencias].join('+'));
      }
    });

    it('rechaza la firma repetida y la firma sobre un documento que ya no está vigente', async () => {
      const documentoId = await crearDocumento();
      const firmado: any = await firmar(documentoId, 'pdf-0', 1, 'pdf-1');
      await expect(
        firmar(documentoId, firmado.nuxeo_enlace, 1, 'pdf-1b'),
      ).rejects.toMatchObject({ motivo: 'ya_firmo' });
      await documentoModel.updateOne(
        { _id: documentoId },
        { $set: { activo: false } },
      );
      await expect(
        firmar(documentoId, firmado.nuxeo_enlace, 2, 'pdf-2'),
      ).rejects.toMatchObject({ motivo: 'no_vigente' });
    });
  });

  describe('actualización general del plan', () => {
    it('el PUT no puede cambiar el turno ni los checks', async () => {
      const planId = await crearPlan({
        estado_id: EN_FIRMA,
        confirmaciones: confirmados(1),
      });
      const { token } = await tomarFirma(planId, 1);
      await planes.put(planId, {
        bloqueo: null,
        confirmaciones: [],
        fuente: 3,
      } as any);
      const plan: any = await planModel
        .findById(planId)
        .select('+bloqueo')
        .lean();
      expect(plan.bloqueo.token).toBe(token);
      expect(plan.confirmaciones).toHaveLength(1);
      expect(plan.fuente).toBe(3);
    });

    it('las consultas generales no muestran el token, aunque se pida el campo', async () => {
      const planId = await crearPlan({ estado_id: EN_FIRMA });
      await tomarFirma(planId, 1);
      const [sinCampos]: any[] = await planes.getAll({
        query: `_id:${planId}`,
      } as any);
      expect(sinCampos.bloqueo).toBeUndefined();
      const [conCampo]: any[] = await planes.getAll({
        query: `_id:${planId}`,
        fields: 'bloqueo',
      } as any);
      expect(conCampo?.bloqueo?.token).toBeUndefined();
      const porId: any = await planes.getById(planId);
      expect(porId.toObject().bloqueo).toBeUndefined();
    });
  });
});
