import { calcularMontoYCuota } from './calculo-solicitud';

describe('calcularMontoYCuota', () => {
  it('resta la entrada y divide el monto entre el plazo', () => {
    // Arrange
    const precio = 1250;
    const entrada = 50;
    const plazo = 12;

    // Act
    const resultado = calcularMontoYCuota(precio, entrada, plazo);

    // Assert
    expect(resultado).toEqual({ monto: 1200, cuotaReferencial: 100 });
  });

  it('rechaza una entrada igual o mayor al precio', () => {
    // Arrange
    const precio = 300;
    const entrada = 300;

    // Act
    const calcular = () => calcularMontoYCuota(precio, entrada, 6);

    // Assert
    expect(calcular).toThrow('La entrada debe ser menor que el precio');
  });
});
