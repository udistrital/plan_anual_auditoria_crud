import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { FilterDto } from '../filters/filters.dto';
import { FiltersService } from '../filters/filters.service';
import { Documento } from './schemas/documento.schema';
import { DocumentoDTO } from './dto/documento.dto';
import { GuardarFirmaDocumentoDto } from './dto/firma-documento.dto';

export class FirmaDocumentoInvalidaError extends Error {}

/** El documento no está como se esperaba: no se escribió nada y el controlador responde 409 */
export class FirmaDocumentoConflictoError extends Error {
  constructor(
    message: string,
    readonly motivo: 'no_vigente' | 'documento_cambio' | 'ya_firmo',
  ) {
    super(message);
  }
}

@Injectable()
export class DocumentoService {
  private readonly referenciaTipo: { Nombre: string }[] = [
    { Nombre: 'Plan Auditoria' },
    { Nombre: 'Auditoria' },
  ];

  constructor(
    @InjectModel(Documento.name)
    private readonly DocumentoModel: Model<Documento>,
    // @InjectModel(PlanAuditoria.name)
    //private readonly PlanAuditoriaModel: Model<PlanAuditoria>,
    //@InjectModel(Auditoria.name)
    //private readonly AuditoriaModel: Model<Auditoria>
  ) {}

  private populateFields(): any[] {
    return [{ path: '' }];
  }

  /*private async checkRelated(DocumentoDTO: DocumentoDTO) {
        const referenciaValida = this.referenciaTipo.find(
            (tipo) => tipo.Nombre === DocumentoDTO.referencia_tipo
        );
    
        if (!referenciaValida) {
            throw new Error(`Tipo de referencia con id ${DocumentoDTO.referencia_tipo} no es válido`);
        }

        if (DocumentoDTO.referencia_id) {
            let actividad;
            if (DocumentoDTO.referencia_tipo === 'Plan Auditoria') { 
                actividad = await this.PlanAuditoriaModel
                    .findById(DocumentoDTO.referencia_id)
                    .exec();
            } else if (DocumentoDTO.referencia_tipo === 'Auditoria') { 
                actividad = await this.AuditoriaModel
                    .findById(DocumentoDTO.referencia_id)
                    .exec();
            }
            if (!actividad) {
                throw new Error(
                    `Documento relacionado con id ${DocumentoDTO.referencia_id} no existe en ${referenciaValida.Nombre}`,
                );
            }
        }
    }*/

  async post(DocumentoDTO: DocumentoDTO): Promise<Documento> {
    const fecha = new Date();
    const documentoData: DocumentoDTO = {
      ...DocumentoDTO,
      activo: true,
      fecha_creacion: fecha,
    };
    // await this.checkRelated(DocumentoDTO);
    return await this.DocumentoModel.create(documentoData);
  }

  async getAll(filterDto: FilterDto): Promise<Documento[]> {
    const filtersService = new FiltersService(filterDto);
    let populateFields = [];
    if (filtersService.isPopulated()) {
      populateFields = this.populateFields();
    }
    return (await this.DocumentoModel.find(
      filtersService.getQuery(),
      filtersService.getFields() as any,
      filtersService.getLimitAndOffset(),
    )
      .sort(filtersService.getSortBy())
      .populate(populateFields)
      .lean()
      .exec()) as unknown as Documento[];
  }

  async getById(id: string): Promise<Documento> {
    const planAuditoria = await this.DocumentoModel.findById(id).exec();
    if (!planAuditoria) {
      throw new Error(`${id} no existe`);
    }
    return planAuditoria;
  }

  async put(id: string, DocumentoDTO: DocumentoDTO): Promise<Documento> {
    if (DocumentoDTO.fecha_creacion) {
      delete DocumentoDTO.fecha_creacion;
    }
    // await this.checkRelated(DocumentoDTO);
    const update = await this.DocumentoModel.findByIdAndUpdate(
      id,
      DocumentoDTO,
      { new: true },
    ).exec();
    if (!update) {
      throw new Error(`Documento relacionada con id ${id} no existe`);
    }
    return update;
  }

  /**
   * Agrega una firma (#979): en una sola operación reemplaza el PDF por el firmado y suma el firmante a
   * metadatos.firmas, solo si el documento sigue vigente, su PDF es el que se firmó y esa dependencia no ha
   * firmado. Una firma demorada o repetida nunca reemplaza un PDF más reciente.
   */
  async guardarFirma(id: string, dto: GuardarFirmaDocumentoDto) {
    if (!Types.ObjectId.isValid(id ?? '')) {
      throw new FirmaDocumentoInvalidaError('El id del documento no es válido');
    }
    const texto = (valor: any, campo: string) => {
      if (typeof valor !== 'string' || !valor.trim()) {
        throw new FirmaDocumentoInvalidaError(`${campo} es obligatorio`);
      }
      return valor;
    };
    const entero = (valor: any, campo: string) => {
      const numero = Number(valor);
      if (valor === null || valor === '' || !Number.isInteger(numero)) {
        throw new FirmaDocumentoInvalidaError(
          `${campo} debe ser un número entero`,
        );
      }
      return numero;
    };
    const base = texto(dto?.nuxeo_enlace_base, 'nuxeo_enlace_base');
    const enlace = texto(dto?.nuxeo_enlace, 'nuxeo_enlace');
    const nuxeoId = entero(dto?.nuxeo_id, 'nuxeo_id');
    const firma = dto?.firma;
    const dependenciaId = entero(firma?.dependencia_id, 'firma.dependencia_id');
    const firmante = {
      dependencia_id: dependenciaId,
      usuario_id: entero(firma?.usuario_id, 'firma.usuario_id'),
      nombre: texto(firma?.nombre, 'firma.nombre'),
      cargo: firma?.cargo,
      oficina: firma?.oficina,
      tipo_id: firma?.tipo_id,
      identificacion: firma?.identificacion,
      fecha: new Date(),
    };

    const actualizado = await this.DocumentoModel.findOneAndUpdate(
      {
        _id: id,
        activo: true,
        nuxeo_enlace: base,
        'metadatos.firmas.dependencia_id': { $ne: dependenciaId },
      },
      {
        $set: {
          nuxeo_id: nuxeoId,
          nuxeo_enlace: enlace,
          'metadatos.firmado': true,
        },
        $push: { 'metadatos.firmas': firmante },
      },
      { new: true },
    )
      .lean()
      .exec();
    if (actualizado) return actualizado;

    const actual: any = await this.DocumentoModel.findById(id).lean().exec();
    if (!actual) throw new Error(`${id} no existe`);
    if (!actual.activo) {
      throw new FirmaDocumentoConflictoError(
        'El documento ya no está vigente',
        'no_vigente',
      );
    }
    const firmas: any[] = actual.metadatos?.firmas ?? [];
    if (firmas.some((f) => f?.dependencia_id === dependenciaId)) {
      throw new FirmaDocumentoConflictoError(
        'La dependencia ya firmó el documento',
        'ya_firmo',
      );
    }
    throw new FirmaDocumentoConflictoError(
      'El documento cambió desde que se tomó para firmar',
      'documento_cambio',
    );
  }

  async delete(id: string): Promise<Documento> {
    const deleted = await this.DocumentoModel.findByIdAndUpdate(
      id,
      { activo: false },
      { new: true },
    ).exec();
    if (!deleted) {
      throw new Error(`${id} no existe`);
    }
    return deleted;
  }

  async count(filterDto: FilterDto): Promise<number> {
    const filtersService = new FiltersService(filterDto);

    return await this.DocumentoModel.countDocuments(
      filtersService.getQuery(),
    ).exec();
  }
}
