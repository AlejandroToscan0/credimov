import { armarContenido } from './contenido-acreditacion';

describe('armarContenido', () => {
  it('pone los cinco datos de RN-06 y la firma', () => {
    // Arrange
    const datos = {
      codigo: 'AC-0123456789AB',
      numeroSolicitud: 'SOL-000012',
      cuotaMaxima: 272,
      mesesEvaluados: 3,
      venceEn: new Date('2026-12-17T15:00:00Z'),
    };

    // Act
    const contenido = armarContenido(datos, 'firma-de-prueba');

    // Assert
    expect(contenido).toBe(
      'CREDIMOV|ACRED|AC-0123456789AB,SOL-000012,272.00,3,2026-12-17T15:00:00Z.firma-de-prueba',
    );
  });
});
