import mongoose from 'mongoose';
import { HallazgoRemisionSchema } from './hallazgo-remision.schema';

// #987: respuesta de la dependencia destino (aceptar o rechazar la remisión)
describe('HallazgoRemisionSchema (respuesta)', () => {
  const RemisionModelo = mongoose.model(
    'HallazgoRemisionSchemaSpec',
    HallazgoRemisionSchema,
  );

  it('las remisiones nuevas quedan sin respuesta', () => {
    const remision = new RemisionModelo({ estado: 'pendiente' });

    expect(remision.estado).toBe('pendiente');
    expect(remision.respuesta_observacion).toBeNull();
    expect(remision.respondida_por).toBeNull();
    expect(remision.respondida_por_rol).toBeNull();
    expect(remision.fecha_respuesta).toBeNull();
  });

  it('guarda la respuesta con sus tipos', () => {
    const remision = new RemisionModelo({
      estado: 'rechazada',
      respuesta_observacion: 'No corresponde a la dependencia',
      respondida_por: '9876',
      respondida_por_rol: 'ASISTENTE_DEPENDENCIA',
      fecha_respuesta: '2026-12-28T15:00:00.000Z',
    });

    expect(remision.respuesta_observacion).toBe(
      'No corresponde a la dependencia',
    );
    expect(remision.respondida_por).toBe(9876);
    expect(remision.respondida_por_rol).toBe('ASISTENTE_DEPENDENCIA');
    expect(remision.fecha_respuesta).toEqual(
      new Date('2026-12-28T15:00:00.000Z'),
    );
  });

  it('reabrir la respuesta (compensación del MID) deja los campos en null', () => {
    const remision = new RemisionModelo({
      estado: 'pendiente',
      respuesta_observacion: null,
      respondida_por: null,
      respondida_por_rol: null,
      fecha_respuesta: null,
    });

    expect(
      remision.validateSync()?.errors?.respuesta_observacion,
    ).toBeUndefined();
    expect(remision.fecha_respuesta).toBeNull();
  });
});
