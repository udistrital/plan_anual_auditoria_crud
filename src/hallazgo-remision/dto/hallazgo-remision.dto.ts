import { ApiProperty } from '@nestjs/swagger';
import { Types } from 'mongoose';

export class HallazgoRemisionDTO {
  @ApiProperty()
  readonly hallazgo_id: Types.ObjectId;

  @ApiProperty()
  readonly dependencia_origen_id: number;

  @ApiProperty()
  readonly dependencia_destino_id: number[];

  @ApiProperty()
  readonly usuario_id: number;

  @ApiProperty()
  readonly usuario_rol?: string;

  @ApiProperty()
  readonly observacion: string;

  @ApiProperty({
    description:
      "Estado de la remisión: 'pendiente' al remitir; 'aceptada' o 'rechazada' cuando responde la dependencia destino",
  })
  readonly estado: string;

  @ApiProperty({
    required: false,
    nullable: true,
    description:
      'Motivo del rechazo u observación al aceptar, escrito por la dependencia destino',
  })
  readonly respuesta_observacion?: string | null;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'ID de la persona (Terceros) que respondió la remisión',
  })
  readonly respondida_por?: number | null;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'Rol con el que se respondió la remisión',
  })
  readonly respondida_por_rol?: string | null;

  @ApiProperty({
    required: false,
    type: Date,
    nullable: true,
    description: 'Fecha en que la dependencia destino respondió la remisión',
  })
  readonly fecha_respuesta?: Date | null;

  @ApiProperty()
  activo: boolean;

  @ApiProperty()
  fecha_creacion: Date;

  @ApiProperty()
  fecha_modificacion: Date;
}
