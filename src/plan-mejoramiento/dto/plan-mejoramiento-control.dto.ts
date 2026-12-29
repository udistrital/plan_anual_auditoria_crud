import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OPERACIONES_BLOQUEO,
  OperacionBloqueo,
} from '../schema/plan-mejoramiento.schema';

/*
 * Cuerpos de las operaciones condicionadas del plan (#979). El CRUD no conoce los códigos de estado:
 * el MID envía en cada solicitud los estados en los que la operación es válida.
 */

export class ConfirmarDependenciaDto {
  @ApiProperty() dependencia_id: number;
  @ApiProperty() usuario_id: number;
  @ApiPropertyOptional() usuario_rol?: string;
  @ApiProperty({
    type: [Number],
    description: 'Estados del plan en los que se puede confirmar',
  })
  estados_permitidos: number[];
}

export class RetirarConfirmacionesDto {
  @ApiProperty({
    type: [Number],
    description:
      'Dependencias que pierden el check. Vacío: solo comprueba que el plan se pueda editar.',
  })
  dependencia_ids: number[];
  @ApiProperty({
    type: [Number],
    description: 'Estados del plan en los que se puede editar',
  })
  estados_permitidos: number[];
}

export class TomarBloqueoDto {
  @ApiProperty({ enum: OPERACIONES_BLOQUEO }) operacion: OperacionBloqueo;
  @ApiProperty() dependencia_id: number;
  @ApiProperty() usuario_id: number;
  @ApiProperty({ type: [Number] }) estados_permitidos: number[];
  @ApiPropertyOptional({
    type: [Number],
    description:
      'Si se envía, el turno solo se entrega si todas estas dependencias tienen el check',
  })
  dependencias_requeridas?: number[];
  @ApiPropertyOptional({
    description: 'Duración del turno en segundos (60 a 900). Por defecto 300.',
  })
  duracion_segundos?: number;
}

export class LiberarBloqueoDto {
  @ApiProperty() token: string;
}

export class HistorialTransicionDto {
  @ApiProperty() usuario_id: number;
  @ApiPropertyOptional() usuario_rol?: string;
  @ApiPropertyOptional() observacion?: string;
}

export class TransicionPlanDto {
  @ApiProperty({ type: [Number] }) estados_origen: number[];
  @ApiProperty() estado_destino: number;
  @ApiPropertyOptional({
    description: 'Exige que el turno lo tenga quien envía este token',
  })
  token?: string;
  @ApiPropertyOptional({
    description: 'Exige que nadie tenga el turno (libre o vencido)',
  })
  exigir_bloqueo_libre?: boolean;
  @ApiPropertyOptional({ description: 'Libera el turno al cambiar de estado' })
  liberar_bloqueo?: boolean;
  @ApiPropertyOptional({ description: 'Quita todos los checks' })
  vaciar_confirmaciones?: boolean;
  @ApiPropertyOptional({
    type: [Number],
    description: 'Quita el check de estas dependencias',
  })
  retirar_confirmaciones?: number[];
  @ApiProperty({ type: HistorialTransicionDto })
  historial: HistorialTransicionDto;
}

export class CamposFormulacionDto {
  @ApiPropertyOptional() fecha_fin?: Date | string | null;
  @ApiProperty({ type: [Number] }) estados_permitidos: number[];
}
