import mongoose from 'mongoose';
import { HallazgoSchema } from './hallazgo.schema';

// #987: campos de la remisión con visibilidad y de la formulación terminada del hallazgo remitido
describe('HallazgoSchema (remisión)', () => {
  const HallazgoModelo = mongoose.model('HallazgoSchemaSpec', HallazgoSchema);

  it('los hallazgos nuevos quedan sin dependencia responsable y en formulación', () => {
    const hallazgo = new HallazgoModelo({});

    expect([...hallazgo.dependencia_responsable_id]).toEqual([]);
    expect(hallazgo.fecha_formulacion_terminada).toBeNull();
    expect(hallazgo.formulacion_terminada_por).toBeNull();
    expect(hallazgo.formulacion_terminada_por_rol).toBeNull();
  });

  it('dependencia_responsable_id guarda números', () => {
    const hallazgo = new HallazgoModelo({
      dependencia_responsable_id: ['22', 24],
    });

    expect([...hallazgo.dependencia_responsable_id]).toEqual([22, 24]);
  });

  it('el filtro dependencia_responsable_id__in compara como número aunque llegue como texto', () => {
    // FiltersService arma { $in: ['22', '24'] } para los campos terminados en "id" que no son ObjectId
    const filtro = HallazgoModelo.where({
      dependencia_responsable_id: { $in: ['22', '24'] },
    }).cast(HallazgoModelo);

    expect(filtro).toEqual({ dependencia_responsable_id: { $in: [22, 24] } });
  });

  it('tiene el índice para la consulta de la dependencia destino', () => {
    const indices = HallazgoSchema.indexes().map(([campos]) => campos);

    expect(indices).toContainEqual({
      dependencia_responsable_id: 1,
      activo: 1,
    });
  });
});
