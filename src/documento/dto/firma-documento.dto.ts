import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Firmante que se agrega a metadatos.firmas (#979). Guarda lo que pide la última etapa de firma. */
export class FirmanteDocumentoDto {
  @ApiProperty() dependencia_id: number;
  @ApiProperty() usuario_id: number;
  @ApiProperty() nombre: string;
  @ApiPropertyOptional() cargo?: string;
  @ApiPropertyOptional() oficina?: string;
  @ApiPropertyOptional() tipo_id?: string;
  @ApiPropertyOptional() identificacion?: string;
}

/** Guarda un PDF firmado solo si el vigente sigue siendo el que se tomó para firmar (#979) */
export class GuardarFirmaDocumentoDto {
  @ApiProperty({ description: 'nuxeo_enlace del PDF que se firmó' })
  nuxeo_enlace_base: string;
  @ApiProperty() nuxeo_id: number;
  @ApiProperty({ description: 'nuxeo_enlace del PDF firmado' })
  nuxeo_enlace: string;
  @ApiProperty({ type: FirmanteDocumentoDto }) firma: FirmanteDocumentoDto;
}
