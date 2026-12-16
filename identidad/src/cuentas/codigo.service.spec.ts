import { CodigoService } from './codigo.service';

describe('CodigoService', () => {
  let servicio: CodigoService;

  beforeAll(() => {
    process.env.OTP_PEPPER = 'semilla-solo-de-pruebas';
    servicio = new CodigoService();
  });

  it('genera códigos de seis dígitos', () => {
    // Act
    const codigos = Array.from({ length: 200 }, () => servicio.generar());

    // Assert
    expect(codigos.every((codigo) => /^\d{6}$/.test(codigo))).toBe(true);
  });

  it('guarda un resumen y no el código', () => {
    // Act
    const resumen = servicio.resumen('123456', 'u-1');

    // Assert
    expect(resumen).toMatch(/^[a-f0-9]{64}$/);
    expect(resumen).not.toContain('123456');
  });

  it('distingue el código correcto, uno incorrecto y el de otra cuenta', () => {
    // Arrange
    const resumen = servicio.resumen('123456', 'u-1');

    // Act
    const resultados = [
      servicio.coincide('123456', 'u-1', resumen),
      servicio.coincide('999999', 'u-1', resumen),
      servicio.coincide('123456', 'u-2', resumen),
      servicio.coincide('123456', 'u-1', 'dañado'),
    ];

    // Assert
    expect(resultados).toEqual([true, false, false, false]);
  });
});
