import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import mongoose, { Document, Types } from 'mongoose';

@Schema({ collection: 'hallazgo', versionKey: false })
export class Hallazgo extends Document {
  @Prop({ type: mongoose.Schema.Types.ObjectId, required: true })
  auditoria_id: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, required: true })
  informe_id: Types.ObjectId;

  @Prop({ type: mongoose.Schema.Types.ObjectId, required: true })
  subtema_id: Types.ObjectId;

  @Prop({ required: true })
  titulo: string;

  @Prop({ required: true })
  criterio: string;

  @Prop({ required: true })
  descripcion: string;

  @Prop({ required: false })
  no_hallazgo: string;

  @Prop({ default: false })
  rechazado: boolean;

  @Prop({ required: false, default: null })
  rechazado_por: number | null;

  @Prop({ required: false, default: null })
  rechazado_por_rol: string | null;

  // Dependencias a cargo de formular el hallazgo en el plan de mejoramiento.
  // Vacío = las de auditoria_padre.dependencia_id; la remisión la reemplaza por la destino.
  @Prop({ required: false, type: [Number], default: [] })
  dependencia_responsable_id: number[];

  // Cuándo la dependencia responsable de un hallazgo remitido declaró terminada su formulación
  // (null = en formulación). Se reinicia al remitir; el MID la invalida si es anterior al último rechazo del plan.
  @Prop({ required: false, type: Date, default: null })
  fecha_formulacion_terminada: Date | null;

  @Prop({ required: false, default: null })
  formulacion_terminada_por: number | null;

  @Prop({ required: false, default: null })
  formulacion_terminada_por_rol: string | null;

  @Prop({ default: true })
  activo: boolean;

  @Prop({ required: false })
  fecha_creacion?: Date;

  @Prop({ required: false })
  fecha_modificacion?: Date;
}

export const HallazgoSchema = SchemaFactory.createForClass(Hallazgo);
// Consulta de la dependencia destino: hallazgos remitidos a sus dependencias (dependencia_responsable_id__in)
HallazgoSchema.index({ dependencia_responsable_id: 1, activo: 1 });
