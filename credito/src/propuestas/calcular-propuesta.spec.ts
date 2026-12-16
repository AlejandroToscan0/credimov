import { armarPropuesta, sugerir } from './calcular-propuesta';

const reglas = { porcentajeMinimoParcial: 50, redondeoParcial: 50 };
const compra = { montoFinanciar: 1200, plazoMeses: 12, cuotaPedida: 100 };

describe('sugerir (RN-03)', () => {
  it.each([
    ['completo si la cuota entra', 272, 'completo', 1200],
    ['completo si la cuota es igual a la máxima', 100, 'completo', 1200],
    ['parcial, el caso de la propuesta del proyecto', 84, 'parcial', 1000],
    ['parcial con el perfil de ingresos bajos', 80, 'parcial', 950],
    ['parcial si cubre justo la mitad', 50, 'parcial', 600],
    ['no recomendado si cubre menos de la mitad', 49.99, 'no_recomendado', 0],
    ['no recomendado si no queda nada disponible', 0, 'no_recomendado', 0],
  ])('%s', (_caso, cuotaMaxima, tipo, monto) => {
    // Act
    const sugerencia = sugerir(compra, cuotaMaxima, reglas);

    // Assert
    expect(sugerencia).toEqual({ tipo, monto });
  });

  it('no sugiere parcial si al redondear no queda monto', () => {
    // Arrange
    const pequena = { montoFinanciar: 60, plazoMeses: 2, cuotaPedida: 30 };

    // Act
    const sugerencia = sugerir(pequena, 20, reglas);

    // Assert
    expect(sugerencia).toEqual({ tipo: 'no_recomendado', monto: 0 });
  });

  it('usa los valores de los parámetros y no unos fijos', () => {
    // Act
    const sugerencia = sugerir(compra, 84, {
      porcentajeMinimoParcial: 90,
      redondeoParcial: 100,
    });

    // Assert
    expect(sugerencia.tipo).toBe('no_recomendado');
  });
});

describe('armarPropuesta', () => {
  it('calcula la cuota y la diferencia del crédito parcial', () => {
    // Act
    const propuesta = armarPropuesta(compra, { tipo: 'parcial', monto: 1000 });

    // Assert
    expect(propuesta).toEqual({
      montoFinanciado: 1000,
      cuota: 83.33,
      plazoMeses: 12,
      diferencia: 200,
    });
  });

  it('el crédito completo financia lo solicitado aunque llegue otro monto', () => {
    // Act
    const propuesta = armarPropuesta(compra, {
      tipo: 'completo',
      monto: 5000,
      plazo: 10,
    });

    // Assert
    expect(propuesta).toMatchObject({
      montoFinanciado: 1200,
      cuota: 120,
      diferencia: 0,
    });
  });

  it('el no recomendado queda sin cuota ni plazo', () => {
    // Act
    const propuesta = armarPropuesta(compra, { tipo: 'no_recomendado' });

    // Assert
    expect(propuesta).toEqual({
      montoFinanciado: 0,
      cuota: null,
      plazoMeses: null,
      diferencia: 1200,
    });
  });

  it.each([
    ['sin monto', undefined, 'necesita un monto'],
    ['igual al solicitado', 1200, 'menor que el monto solicitado'],
  ])('rechaza el crédito parcial %s', (_caso, monto, mensaje) => {
    // Act
    const armar = () => armarPropuesta(compra, { tipo: 'parcial', monto });

    // Assert
    expect(armar).toThrow(mensaje);
  });
});
