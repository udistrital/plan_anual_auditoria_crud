import { ApiProperty } from '@nestjs/swagger';

export class CreateHallazgoDTO {
  @ApiProperty({ description: 'ID de la auditoría' })
  readonly auditoria_id: string;

  @ApiProperty({ description: 'ID del informe' })
  readonly informe_id: string;

  @ApiProperty({ description: 'ID del subtema padre' })
  readonly subtema_id: string;

  @ApiProperty({ description: 'Título del hallazgo' })
  readonly titulo: string;

  @ApiProperty({ description: 'Criterio del hallazgo' })
  readonly criterio: string;

  @ApiProperty({
    description:
      'Descripción del hallazgo: texto plano (registros anteriores), HTML de texto enriquecido o NuxeoEnlace:<uuid> si tiene imágenes',
  })
  readonly descripcion: string;

  @ApiProperty({
    required: false,
    default: false,
    description: 'Indica si el hallazgo fue rechazado',
  })
  rechazado?: boolean;

  @ApiProperty({
    required: false,
    default: null,
    description: 'ID del usuario que rechazó el hallazgo',
  })
  rechazado_por?: number | null;

  @ApiProperty({
    required: false,
    default: null,
    description: 'Rol del usuario que rechazó el hallazgo',
  })
  rechazado_por_rol?: string | null;

  @ApiProperty({
    required: false,
    default: true,
    description: 'Estado activo del hallazgo',
  })
  activo?: boolean;
}

export class UpdateHallazgoDTO {
  @ApiProperty({ required: false, description: 'Título del hallazgo' })
  readonly titulo?: string;

  @ApiProperty({ required: false, description: 'Criterio del hallazgo' })
  readonly criterio?: string;

  @ApiProperty({
    required: false,
    description:
      'Descripción del hallazgo: texto plano (registros anteriores), HTML de texto enriquecido o NuxeoEnlace:<uuid> si tiene imágenes',
  })
  readonly descripcion?: string;

  @ApiProperty({
    required: false,
    description:
      'Número del hallazgo (jerárquico tema.subtema.hallazgo), sellado al aprobar el informe final',
  })
  readonly no_hallazgo?: string;

  @ApiProperty({
    required: false,
    description: 'Indica si el hallazgo fue rechazado',
  })
  readonly rechazado?: boolean;

  @ApiProperty({
    required: false,
    description: 'ID del usuario que rechazó el hallazgo',
  })
  readonly rechazado_por?: number | null;

  @ApiProperty({
    required: false,
    description: 'Rol del usuario que rechazó el hallazgo',
  })
  readonly rechazado_por_rol?: string | null;

  @ApiProperty({
    required: false,
    type: [Number],
    description:
      'Dependencias (Oikos) a cargo de formular el hallazgo en el plan de mejoramiento. Vacío = las de la auditoría; la remisión la reemplaza por la dependencia destino',
  })
  readonly dependencia_responsable_id?: number[];

  @ApiProperty({
    required: false,
    type: Date,
    nullable: true,
    description:
      'Fecha en que la dependencia responsable de un hallazgo remitido declaró terminada su formulación (null = en formulación)',
  })
  readonly fecha_formulacion_terminada?: Date | null;

  @ApiProperty({
    required: false,
    nullable: true,
    description:
      'ID de la persona que marcó la formulación del hallazgo remitido como terminada',
  })
  readonly formulacion_terminada_por?: number | null;

  @ApiProperty({
    required: false,
    nullable: true,
    description:
      'Rol con el que se marcó la formulación del hallazgo remitido como terminada',
  })
  readonly formulacion_terminada_por_rol?: string | null;
}

export class HallazgoDTO {
  @ApiProperty()
  readonly auditoria_id: string;

  @ApiProperty()
  readonly informe_id: string;

  @ApiProperty()
  readonly subtema_id: string;

  @ApiProperty()
  readonly titulo: string;

  @ApiProperty()
  readonly criterio: string;

  @ApiProperty()
  readonly descripcion: string;

  @ApiProperty()
  readonly rechazado: boolean;

  @ApiProperty()
  readonly rechazado_por: number | null;

  @ApiProperty()
  readonly rechazado_por_rol: string | null;

  @ApiProperty({ type: [Number] })
  readonly dependencia_responsable_id: number[];

  @ApiProperty({ type: Date, nullable: true })
  readonly fecha_formulacion_terminada: Date | null;

  @ApiProperty({ nullable: true })
  readonly formulacion_terminada_por: number | null;

  @ApiProperty({ nullable: true })
  readonly formulacion_terminada_por_rol: string | null;

  @ApiProperty()
  activo: boolean;
}
