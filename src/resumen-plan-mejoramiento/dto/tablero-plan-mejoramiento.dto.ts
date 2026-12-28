import { ApiProperty } from '@nestjs/swagger';

export class TableroPlanMejoramientoQueryDto {
  @ApiProperty({
    required: false,
    description: 'Vigencia de los planes. Obligatoria si no se envía plan_id.',
  })
  readonly vigencia_id?: string;

  @ApiProperty({
    required: false,
    description:
      'Un solo plan de mejoramiento. Si se envía, se ignora la vigencia.',
  })
  readonly plan_id?: string;

  @ApiProperty({
    required: true,
    description:
      'Estado de la auditoría interna con informe final aprobado: desde ahí se espera su plan.',
  })
  readonly estado_auditoria_id: string;

  @ApiProperty({
    required: true,
    description: 'documento.tipo_id de los soportes de avance de las acciones.',
  })
  readonly tipo_soporte_id: string;
}

export type OrigenPlan = 'INTERNA' | 'EXTERNA';

/** Plan de la vigencia, o auditoría que todavía no tiene plan (`_id` en null). */
export interface PlanTablero {
  _id: string | null;
  origen: OrigenPlan;
  /** Auditoría interna o externa de origen. */
  auditoria_id: string | null;
  /** Estado de la auditoría interna; null en las externas. */
  estado_auditoria_id: number | null;
  vigencia_id: number | null;
  estado_id: number | null;
  fuente: number | null;
  tipo_evaluacion_id: number | null;
  codigo: string;
  nombre: string;
  /** Entidad auditora; solo en las externas. */
  nombre_entidad: string | null;
  dependencia_ids: number[];
  fecha_apertura: Date | null;
  fecha_limite: Date | null;
  /** Fecha del estado actual del plan (radicación, devolución o aprobación). */
  fecha_estado: Date | null;
  fecha_aprobacion_informe: Date | null;
  /** Registro de la auditoría externa en el sistema. */
  fecha_registro_externa: Date | null;
  auditores: { auditor_id: number; lider: boolean }[];
  /** Auditores asignados a la auditoría interna de origen. */
  auditores_auditoria: number[];
}

export interface AccionTablero {
  _id: string;
  plan_mejoramiento_id: string;
  no_accion: string;
  descripcion: string;
  tipo_id: number | null;
  fecha_inicio: Date | null;
  fecha_fin: Date | null;
  estado_id: number | null;
  en_revision: boolean;
  responsables: { dependencia_id: number; lider: boolean }[];
  total_soportes: number;
  fecha_ultimo_soporte: Date | null;
  calificacion: number | null;
  fecha_calificacion: Date | null;
}

export interface DatosTablero {
  planes: PlanTablero[];
  acciones: AccionTablero[];
}
