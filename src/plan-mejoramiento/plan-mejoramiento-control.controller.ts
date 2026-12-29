import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  CamposFormulacionDto,
  ConfirmarDependenciaDto,
  LiberarBloqueoDto,
  RetirarConfirmacionesDto,
  TomarBloqueoDto,
  TransicionPlanDto,
} from './dto/plan-mejoramiento-control.dto';
import {
  ConflictoPlanError,
  DatosInvalidosError,
  NoEncontradoError,
  PlanMejoramientoControlService,
} from './plan-mejoramiento-control.service';

/**
 * Operaciones condicionadas del plan de mejoramiento (#979): checks, turno y cambios de estado.
 * Rutas con el segmento fijo primero y el id al final (estándar WSO2).
 * 409: la condición no se cumplió y no se escribió nada; `Data` trae el motivo.
 */
@ApiTags('plan-mejoramiento')
@Controller('plan-mejoramiento')
export class PlanMejoramientoControlController {
  constructor(private readonly control: PlanMejoramientoControlService) {}

  @Post('confirmaciones/:id')
  @ApiOperation({
    summary:
      'La dependencia marca su check, si el plan es editable y nadie tiene el turno',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: ConfirmarDependenciaDto })
  @ApiResponse({ status: 200, description: 'Check registrado (o ya existía).' })
  @ApiResponse({
    status: 409,
    description: 'Estado no editable o turno ocupado.',
  })
  confirmar(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: ConfirmarDependenciaDto,
  ) {
    return this.responder(
      res,
      () => this.control.confirmar(id, dto),
      'Check registrado',
    );
  }

  @Put('confirmaciones-retiro/:id')
  @ApiOperation({
    summary:
      'Quita checks; también es la guarda de toda edición de acciones del plan',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: RetirarConfirmacionesDto })
  @ApiResponse({
    status: 200,
    description: 'Checks retirados; el plan se puede editar.',
  })
  @ApiResponse({
    status: 409,
    description: 'Estado no editable o turno ocupado.',
  })
  retirarConfirmaciones(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: RetirarConfirmacionesDto,
  ) {
    return this.responder(
      res,
      () => this.control.retirarConfirmaciones(id, dto),
      'Checks retirados',
    );
  }

  @Put('campos-formulacion/:id')
  @ApiOperation({
    summary:
      'Cambia la fecha fin si el plan es editable y nadie tiene el turno',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: CamposFormulacionDto })
  @ApiResponse({ status: 200, description: 'Plan actualizado.' })
  @ApiResponse({
    status: 409,
    description: 'Estado no editable o turno ocupado.',
  })
  actualizarCamposFormulacion(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: CamposFormulacionDto,
  ) {
    return this.responder(
      res,
      () => this.control.actualizarCamposFormulacion(id, dto),
      'Actualizacion Exitosa',
    );
  }

  @Post('bloqueos/:id')
  @ApiOperation({
    summary:
      'Toma el turno del plan si está libre o vencido; devuelve el token',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: TomarBloqueoDto })
  @ApiResponse({ status: 200, description: 'Turno entregado.' })
  @ApiResponse({
    status: 409,
    description: 'Turno ocupado, estado no válido o faltan checks.',
  })
  tomarBloqueo(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: TomarBloqueoDto,
  ) {
    return this.responder(
      res,
      () => this.control.tomarBloqueo(id, dto),
      'Turno entregado',
    );
  }

  @Get('bloqueos/:id')
  @ApiOperation({
    summary: 'Turno vigente del plan, sin el token; null si está libre',
  })
  @ApiParam({ name: 'id', type: 'string' })
  consultarBloqueo(@Res() res, @Param('id') id: string) {
    return this.responder(
      res,
      () => this.control.consultarBloqueo(id),
      'Peticion Exitosa',
    );
  }

  @Put('bloqueos-verificacion/:id')
  @ApiOperation({
    summary: 'Indica si el token es el del turno guardado, sin revelarlo',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: LiberarBloqueoDto })
  verificarTitular(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: LiberarBloqueoDto,
  ) {
    return this.responder(
      res,
      () => this.control.verificarTitular(id, dto),
      'Peticion Exitosa',
    );
  }

  @Put('bloqueos-liberacion/:id')
  @ApiOperation({ summary: 'Libera el turno si el token coincide' })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: LiberarBloqueoDto })
  liberarBloqueo(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: LiberarBloqueoDto,
  ) {
    return this.responder(
      res,
      () => this.control.liberarBloqueo(id, dto),
      'Peticion Exitosa',
    );
  }

  @Put('transiciones/:id')
  @ApiOperation({
    summary:
      'Cambia el estado si se cumple la condición y registra el historial en la misma solicitud',
  })
  @ApiParam({ name: 'id', type: 'string' })
  @ApiBody({ type: TransicionPlanDto })
  @ApiResponse({ status: 200, description: 'Estado cambiado.' })
  @ApiResponse({
    status: 409,
    description:
      'El plan no estaba en el estado esperado o el turno no coincide.',
  })
  transicion(
    @Res() res,
    @Param('id') id: string,
    @Body() dto: TransicionPlanDto,
  ) {
    return this.responder(
      res,
      () => this.control.transicion(id, dto),
      'Estado actualizado',
    );
  }

  private async responder(
    res: any,
    operacion: () => Promise<any>,
    mensaje: string,
  ) {
    try {
      const data = await operacion();
      res.status(HttpStatus.OK).json({
        Success: true,
        Status: HttpStatus.OK,
        Message: mensaje,
        Data: data,
      });
    } catch (error: any) {
      const status =
        error instanceof ConflictoPlanError
          ? HttpStatus.CONFLICT
          : error instanceof NoEncontradoError
            ? HttpStatus.NOT_FOUND
            : error instanceof DatosInvalidosError
              ? HttpStatus.BAD_REQUEST
              : HttpStatus.INTERNAL_SERVER_ERROR;
      res.status(status).json({
        Success: false,
        Status: status,
        Message: error?.message ?? 'Error en el servicio',
        Data:
          error instanceof ConflictoPlanError
            ? error.detalle
            : (error?.message ?? null),
      });
    }
  }
}
