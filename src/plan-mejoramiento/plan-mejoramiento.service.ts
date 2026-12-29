import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { FilterDto } from '../filters/filters.dto';
import { FiltersService } from '../filters/filters.service';
import { PlanMejoramiento } from './schema/plan-mejoramiento.schema';
import { PlanMejoramientoDto } from './dto/plan-mejoramiento.dto';

/**
 * Campos que solo cambian las operaciones condicionadas de PlanMejoramientoControlService (#979).
 * La creación y la actualización general los descartan para que nadie los altere por fuera del control.
 */
const CAMPOS_CONTROLADOS = ['confirmaciones', 'bloqueo'] as const;

function sinCamposControlados<T>(dto: T): T {
  const copia: any = { ...dto };
  for (const campo of CAMPOS_CONTROLADOS) delete copia[campo];
  return copia;
}

/** El token del turno nunca sale en una consulta, aunque se pida con `fields` */
function sinToken<T>(plan: T): T {
  const bloqueo = (plan as any)?.bloqueo;
  if (bloqueo && typeof bloqueo === 'object') delete bloqueo.token;
  return plan;
}

@Injectable()
export class PlanMejoramientoService {
  constructor(
    @InjectModel(PlanMejoramiento.name)
    private readonly planMejoramientoModel: Model<PlanMejoramiento>,
  ) {}

  async post(
    planMejoramientoDto: PlanMejoramientoDto,
  ): Promise<PlanMejoramiento> {
    const fecha = new Date();
    const data: PlanMejoramientoDto = {
      ...sinCamposControlados(planMejoramientoDto),
      activo: true,
      fecha_creacion: fecha,
      fecha_modificacion: fecha,
    };
    return await this.planMejoramientoModel.create(data);
  }

  async getAll(filterDto: FilterDto): Promise<PlanMejoramiento[]> {
    const filtersService = new FiltersService(filterDto);
    const planes = (await this.planMejoramientoModel
      .find(
        filtersService.getQuery(),
        filtersService.getFields() as any,
        filtersService.getLimitAndOffset(),
      )
      .sort(filtersService.getSortBy())
      .lean()
      .exec()) as unknown as PlanMejoramiento[];
    return planes.map(sinToken);
  }

  async getById(id: string): Promise<PlanMejoramiento> {
    const planMejoramiento = await this.planMejoramientoModel
      .findById(id)
      .exec();
    if (!planMejoramiento) {
      throw new Error(`${id} no existe`);
    }
    return planMejoramiento;
  }

  async put(
    id: string,
    planMejoramientoDto: PlanMejoramientoDto,
  ): Promise<PlanMejoramiento> {
    const datos = sinCamposControlados(planMejoramientoDto);
    datos.fecha_modificacion = new Date();

    if (datos.fecha_creacion) {
      delete datos.fecha_creacion;
    }

    const update = await this.planMejoramientoModel
      .findByIdAndUpdate(id, datos, { new: true })
      .exec();
    if (!update) {
      throw new Error(`${id} no existe`);
    }
    return update;
  }

  async delete(id: string): Promise<PlanMejoramiento> {
    const deleted = await this.planMejoramientoModel
      .findByIdAndUpdate(id, { activo: false }, { new: true })
      .exec();
    if (!deleted) {
      throw new Error(`${id} no existe`);
    }
    return deleted;
  }

  async count(filterDto: FilterDto): Promise<number> {
    const filtersService = new FiltersService(filterDto);
    return await this.planMejoramientoModel
      .countDocuments(filtersService.getQuery())
      .exec();
  }
}
