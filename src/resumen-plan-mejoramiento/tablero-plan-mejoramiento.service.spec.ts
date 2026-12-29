import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { TableroPlanMejoramientoService } from './tablero-plan-mejoramiento.service';

const oid = (n: number) => new Types.ObjectId(n.toString(16).padStart(24, '0'));

const filtros = {
  vigencia_id: 1,
  estado_auditoria_id: 7079,
  tipo_soporte_id: 7170,
};

/** Datos de prueba: incluye referencias guardadas como texto y registros que no deben contar. */
const base = (): Record<string, any[]> => ({
  auditoria_padre: [
    {
      _id: oid(1),
      vigencia_id: 1,
      activo: true,
      titulo: 'Contratos',
      tipo_evaluacion_id: 6770,
      dependencia_id: [10],
    },
    { _id: oid(2), vigencia_id: 2, activo: true, titulo: 'Otra vigencia' },
  ],
  auditoria: [
    // Con plan
    {
      _id: oid(11),
      auditoria_padre_id: oid(1),
      activo: true,
      estado_id: 7079,
      consecutivo_no_auditoria: 7,
    },
    // Informe aprobado y sin plan (referencia al padre como texto)
    {
      _id: oid(12),
      auditoria_padre_id: String(oid(1)),
      activo: true,
      estado_id: 7079,
      consecutivo_no_auditoria: 8,
    },
    // Aún sin informe aprobado: no debe aparecer
    {
      _id: oid(13),
      auditoria_padre_id: oid(1),
      activo: true,
      estado_id: 7070,
    },
    // Su plan no tiene vigencia propia
    {
      _id: oid(14),
      auditoria_padre_id: oid(1),
      activo: true,
      estado_id: 7079,
    },
  ],
  auditoria_externa: [
    {
      _id: oid(21),
      vigencia_id: 1,
      activo: true,
      codigo_entidad: 'CGR-1',
      nombre_entidad: 'Contraloría',
      nombre_auditoria: 'Regularidad',
      dependencia_id: [20],
      fecha_creacion: new Date('2026-03-01T15:00:00Z'),
    },
  ],
  plan_mejoramiento: [
    {
      _id: oid(31),
      auditoria_id: String(oid(11)),
      vigencia_id: 1,
      activo: true,
      estado_id: 7084,
    },
    {
      _id: oid(32),
      auditoria_externa_id: oid(21),
      vigencia_id: 1,
      activo: true,
      estado_id: 7081,
      fuente: 9,
      tipo_evaluacion_id: 8459,
    },
    { _id: oid(33), auditoria_id: oid(14), activo: true, estado_id: 7082 },
    {
      _id: oid(34),
      auditoria_id: oid(12),
      vigencia_id: 1,
      activo: false,
      estado_id: 7082,
    },
  ],
  plan_mejoramiento_auditor: [
    {
      plan_mejoramiento_id: oid(31),
      auditor_id: 5,
      auditor_lider: true,
      activo: true,
    },
    { plan_mejoramiento_id: oid(31), auditor_id: 6, activo: false },
  ],
  auditoria_auditor: [
    { auditoria_id: oid(12), auditor_id: 7, asignado: true, activo: true },
    { auditoria_id: oid(12), auditor_id: 8, asignado: false, activo: true },
  ],
  plan_mejoramiento_estado: [
    {
      plan_mejoramiento_id: oid(31),
      actual: true,
      activo: true,
      fecha_ejecucion_estado: new Date('2026-06-12T15:00:00Z'),
    },
  ],
  informe: [
    {
      auditoria_id: oid(12),
      activo: true,
      fecha_aprobacion_informe: new Date('2026-05-02T15:00:00Z'),
    },
    { auditoria_id: oid(12), activo: true, fecha_aprobacion_informe: null },
  ],
  accion_mejora: [
    {
      _id: oid(41),
      plan_mejoramiento_id: oid(31),
      activo: true,
      no_accion: '1',
      en_revision: false,
    },
    { _id: oid(42), plan_mejoramiento_id: oid(31), activo: false },
  ],
  responsable_accion: [
    {
      accion_mejora_id: oid(41),
      dependencia_id: 10,
      dependencia_lider: true,
      activo: true,
    },
    { accion_mejora_id: oid(41), dependencia_id: 11, activo: true },
  ],
  documento: [
    {
      referencia_id: oid(41),
      tipo_id: 7170,
      activo: true,
      fecha_creacion: new Date('2026-07-01T00:00:00Z'),
    },
    {
      referencia_id: String(oid(41)),
      tipo_id: 7170,
      activo: true,
      fecha_creacion: new Date('2026-08-01T00:00:00Z'),
    },
    { referencia_id: oid(41), tipo_id: 7169, activo: true },
  ],
  calificacion_accion: [
    {
      accion_mejora_id: oid(41),
      actual: true,
      calificacion: 85,
      fecha_calificacion: new Date('2026-09-01T00:00:00Z'),
    },
    { accion_mejora_id: oid(41), actual: false, calificacion: 40 },
  ],
});

/** Conexión en memoria que entiende los filtros del servicio: igualdad, $in y $ne. */
const conexion = (datos: Record<string, any[]>) => {
  const igual = (a: any, b: any) =>
    a instanceof Types.ObjectId && b instanceof Types.ObjectId
      ? a.equals(b)
      : a === b;
  const cumple = (r: any, filtro: any) =>
    Object.entries<any>(filtro).every(([campo, v]) => {
      if (v?.$in) return v.$in.some((x: any) => igual(r[campo], x));
      if (v && '$ne' in Object(v)) return (r[campo] ?? null) !== v.$ne;
      return igual(r[campo], v);
    });
  return {
    collection: jest.fn((nombre: string) => ({
      find: (filtro: any) => ({
        toArray: async () => datos[nombre].filter((r) => cumple(r, filtro)),
      }),
    })),
  };
};

describe('TableroPlanMejoramientoService (#985)', () => {
  let con: ReturnType<typeof conexion>;
  let service: TableroPlanMejoramientoService;

  beforeEach(() => {
    con = conexion(base());
    service = new TableroPlanMejoramientoService(con as any);
  });

  it('trae planes internos y externos, y las auditorías que aún no tienen plan', async () => {
    const { planes } = await service.getDatos(filtros);
    expect(
      planes.map((p) => [p._id, p.origen, p.auditoria_id, p.vigencia_id]),
    ).toEqual([
      [String(oid(31)), 'INTERNA', String(oid(11)), 1],
      [String(oid(32)), 'EXTERNA', String(oid(21)), 1],
      [String(oid(33)), 'INTERNA', String(oid(14)), 1],
      [null, 'INTERNA', String(oid(12)), 1],
    ]);
  });

  it('cruza auditoría, auditores, estado e informe', async () => {
    const { planes } = await service.getDatos(filtros);
    expect(planes[0]).toMatchObject({
      codigo: '7',
      nombre: 'Contratos',
      tipo_evaluacion_id: 6770,
      dependencia_ids: [10],
      auditores: [{ auditor_id: 5, lider: true }],
      fecha_estado: new Date('2026-06-12T15:00:00Z'),
    });
    expect(planes[1]).toMatchObject({
      codigo: 'CGR-1',
      nombre: 'Regularidad',
      nombre_entidad: 'Contraloría',
      fuente: 9,
      fecha_registro_externa: new Date('2026-03-01T15:00:00Z'),
    });
    expect(planes[3]).toMatchObject({
      estado_id: null,
      auditores_auditoria: [7],
      fecha_aprobacion_informe: new Date('2026-05-02T15:00:00Z'),
    });
  });

  it('entrega cada acción con responsables, soportes y calificación vigente', async () => {
    const { acciones } = await service.getDatos(filtros);
    expect(acciones).toHaveLength(1);
    expect(acciones[0]).toMatchObject({
      _id: String(oid(41)),
      responsables: [
        { dependencia_id: 10, lider: true },
        { dependencia_id: 11, lider: false },
      ],
      total_soportes: 2,
      fecha_ultimo_soporte: new Date('2026-08-01T00:00:00Z'),
      calificacion: 85,
    });
  });

  it('con plan_id devuelve solo ese plan', async () => {
    const { planes, acciones } = await service.getDatos({
      ...filtros,
      plan_id: String(oid(31)),
    });
    expect(planes.map((p) => p._id)).toEqual([String(oid(31))]);
    expect(acciones).toHaveLength(1);
  });

  it.each([
    [{ ...filtros, vigencia_id: NaN }],
    [{ ...filtros, plan_id: 'x' }],
    [{ ...filtros, plan_id: '' }],
    [{ ...filtros, tipo_soporte_id: NaN }],
  ])('rechaza parámetros inválidos sin consultar', async (malos) => {
    await expect(service.getDatos(malos)).rejects.toThrow(BadRequestException);
    expect(con.collection).not.toHaveBeenCalled();
  });
});
