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

  it('acepta una entrada de cero y financia todo el precio', () => {
    // Arrange
    const precio = 600;
    const entrada = 0;
    const plazo = 6;

    // Act
    const resultado = calcularMontoYCuota(precio, entrada, plazo);

    // Assert
    expect(resultado).toEqual({ monto: 600, cuotaReferencial: 100 });
  });

  it('redondea la cuota al centavo cuando la división no es exacta', () => {
    // Arrange
    const precio = 1000;
    const entrada = 0;
    const plazo = 3;

    // Act
    const resultado = calcularMontoYCuota(precio, entrada, plazo);

    // Assert
    expect(resultado.cuotaReferencial).toBe(333.33);
  });

  it('no pierde centavos al restar importes con decimales', () => {
    // Arrange
    const precio = 899.99;
    const entrada = 100.1;
    const plazo = 1;

    // Act
    const resultado = calcularMontoYCuota(precio, entrada, plazo);

    // Assert
    expect(resultado).toEqual({ monto: 799.89, cuotaReferencial: 799.89 });
  });

  it('rechaza una entrada mayor al precio', () => {
    // Arrange
    const precio = 300;
    const entrada = 350;

    // Act
    const calcular = () => calcularMontoYCuota(precio, entrada, 6);

    // Assert
    expect(calcular).toThrow('La entrada debe ser menor que el precio');
  });

  it.each([0, -3, 2.5])('rechaza un plazo de %p meses', (plazo) => {
    // Arrange
    const precio = 500;
    const entrada = 100;

    // Act
    const calcular = () => calcularMontoYCuota(precio, entrada, plazo);

    // Assert
    expect(calcular).toThrow('El plazo debe ser de al menos un mes');
  });
});
