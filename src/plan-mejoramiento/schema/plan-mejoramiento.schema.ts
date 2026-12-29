import { Schema, Prop, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

/**
 * Operaciones que pueden reservar el plan (#979): generar el documento y firmar (auditorías internas) o
 * enviar al auditor con la última confirmación (auditorías externas, que no tienen documento firmado).
 */
export const OPERACIONES_BLOQUEO = ['GENERAR', 'FIRMAR', 'ENVIAR'] as const;
export type OperacionBloqueo = (typeof OPERACIONES_BLOQUEO)[number];

/** Check con el que una dependencia confirma sus acciones (#979) */
@Schema({ _id: false, versionKey: false })
export class ConfirmacionPlan {
  @Prop({ required: true })
  dependencia_id: number;

  @Prop({ required: true })
  usuario_id: number;

  @Prop({ required: false })
  usuario_rol: string;

  @Prop({ required: true })
  fecha: Date;
}
export const ConfirmacionPlanSchema =
  SchemaFactory.createForClass(ConfirmacionPlan);

/**
 * Turno sobre el plan (#979): mientras está vigente nadie más genera el documento, firma, edita acciones
 * ni reabre. Solo lo cambian las operaciones condicionadas del servicio; el token no sale en las consultas.
 */
@Schema({ _id: false, versionKey: false })
export class BloqueoPlan {
  @Prop({ required: true, enum: OPERACIONES_BLOQUEO })
  operacion: OperacionBloqueo;

  @Prop({ required: true })
  dependencia_id: number;

  @Prop({ required: true })
  usuario_id: number;

  @Prop({ required: true })
  token: string;

  @Prop({ required: true })
  fecha_expiracion: Date;
}
export const BloqueoPlanSchema = SchemaFactory.createForClass(BloqueoPlan);

@Schema({ collection: 'plan_mejoramiento' })
export class PlanMejoramiento extends Document {
  @Prop({ required: false, type: Types.ObjectId, ref: 'Auditoria' })
  auditoria_id: Types.ObjectId;

  /**
   * Auditoría externa de origen (#953). Presente solo en planes de auditorías externas,
   * que no tienen `auditoria_id`; su presencia marca el origen externo.
   */
  @Prop({ required: false, type: Types.ObjectId, ref: 'AuditoriaExterna' })
  auditoria_externa_id?: Types.ObjectId;

  @Prop({ required: false })
  vigencia_id: number;

  @Prop({ required: false })
  tipo_evaluacion_id: number;

  @Prop({ required: false })
  fecha_apertura: Date;

  @Prop({ required: false })
  fecha_limite: Date;

  /** Fin del plan (#979): ninguna acción puede terminar después. Máximo 12 meses desde la apertura. */
  @Prop({ required: false })
  fecha_fin?: Date;

  @Prop({ required: false })
  estado_id: number;

  @Prop({ required: false })
  fuente: number;

  /** Dependencias que confirmaron sus acciones (#979). Sin versiones: solo los checks vigentes. */
  @Prop({ type: [ConfirmacionPlanSchema], default: [] })
  confirmaciones: ConfirmacionPlan[];

  /** Turno vigente o vencido; `null` cuando está libre (#979) */
  @Prop({ type: BloqueoPlanSchema, default: null, select: false })
  bloqueo?: BloqueoPlan | null;

  @Prop({ required: false })
  activo: boolean;

  @Prop({ required: false })
  fecha_creacion: Date;

  @Prop({ required: false })
  fecha_modificacion: Date;
}

export const PlanMejoramientoSchema =
  SchemaFactory.createForClass(PlanMejoramiento);

PlanMejoramientoSchema.set('versionKey', false);
// Plan de una auditoría externa (consulta desde Fase 4 y desde el registro de la externa)
PlanMejoramientoSchema.index({ auditoria_externa_id: 1 }, { sparse: true });
// Planes de una vigencia (tablero de control, #985)
PlanMejoramientoSchema.index({ vigencia_id: 1, activo: 1 });
