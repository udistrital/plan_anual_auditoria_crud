import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Types } from 'mongoose';

export class PlanMejoramientoDto {
  @ApiProperty()
  readonly auditoria_id: Types.ObjectId;

  @ApiPropertyOptional({
    description:
      'Id de la auditoría externa de origen (solo planes de auditorías externas)',
  })
  readonly auditoria_externa_id?: Types.ObjectId;

  @ApiProperty()
  readonly vigencia_id: number;

  @ApiProperty()
  readonly tipo_evaluacion_id: number;

  @ApiProperty()
  readonly fecha_apertura: Date;

  @ApiProperty()
  readonly fecha_limite: Date;

  @ApiPropertyOptional({
    description:
      'Fin del plan (#979). Se cambia por el MID, que valida el tope de 12 meses y las acciones.',
  })
  readonly fecha_fin?: Date;

  @ApiProperty()
  readonly estado_id: number;

  @ApiProperty()
  readonly fuente: number;

  @ApiProperty()
  activo: boolean;

  @ApiProperty()
  fecha_creacion: Date;

  @ApiProperty()
  fecha_modificacion: Date;
}
