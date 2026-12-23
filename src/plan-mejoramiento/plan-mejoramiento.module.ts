import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  PlanMejoramiento,
  PlanMejoramientoSchema,
} from './schema/plan-mejoramiento.schema';
import {
  PlanMejoramientoEstado,
  PlanMejoramientoEstadoSchema,
} from '../plan-mejoramiento-estado/schema/plan-mejoramiento-estado.schema';
import { PlanMejoramientoController } from './plan-mejoramiento.controller';
import { PlanMejoramientoService } from './plan-mejoramiento.service';
import { PlanMejoramientoControlController } from './plan-mejoramiento-control.controller';
import { PlanMejoramientoControlService } from './plan-mejoramiento-control.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: PlanMejoramiento.name, schema: PlanMejoramientoSchema },
      // Historial de estados que escriben las transiciones condicionadas (#979)
      {
        name: PlanMejoramientoEstado.name,
        schema: PlanMejoramientoEstadoSchema,
      },
    ]),
  ],
  // El controlador de operaciones va primero: sus rutas tienen dos segmentos y no chocan con /:id
  controllers: [PlanMejoramientoControlController, PlanMejoramientoController],
  providers: [PlanMejoramientoService, PlanMejoramientoControlService],
  exports: [PlanMejoramientoService, PlanMejoramientoControlService],
})
export class PlanMejoramientoModule {}
