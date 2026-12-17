import { MovimientosSimuladosService } from '../movimientos/movimientos-simulados.service';
import type { MovimientoSimulado } from '../movimientos/movimientos-simulados.types';
import { PERFILES_MOVIMIENTOS_SIMULADOS } from '../movimientos/perfiles-movimientos.simulados';
import { evaluarCapacidad, variacion } from './evaluar-capacidad';

const reglas = {
  porcentajeCuotaMaxima: 40,
  mesesRequeridos: 3,
  porcentajeVariacionMaxima: 30,
};

function movimiento(
  fecha: string,
  tipo: 'ingreso' | 'egreso',
  categoria: string,
  monto: number,
): MovimientoSimulado {
  return {
    id: `${categoria}-${fecha}`,
    fecha: `${fecha}T00:00:00.000Z`,
    tipo,
    categoria,
    descripcion: 'Movimiento ficticio',
    monto,
    duplicado: false,
    duplicadoDe: null,
  };
}

// Un ingreso por mes: septiembre, octubre y noviembre
function sueldos(...montos: number[]) {
  return montos.map((monto, indice) =>
    movimiento(
      `2026-${String(9 + indice).padStart(2, '0')}-01`,
      'ingreso',
      'sueldo',
      monto,
    ),
  );
}

describe('evaluarCapacidad con los cinco perfiles', () => {
  const simulados = new MovimientosSimuladosService(
    PERFILES_MOVIMIENTOS_SIMULADOS,
    { ahora: () => new Date('2026-12-17T12:00:00Z') },
  );

  // Valores calculados a mano:
  // sueldo fijo     40 % × (980 − 300) = 272
  // ingresos bajos  40 % × (420 − 220) = 80
  it.each([
    ['sueldo fijo', '0000000001', 272],
    ['ingresos bajos', '0000000004', 80],
  ])('acredita la cuota de %s', (_perfil, cedula, cuotaMaxima) => {
    // Arrange
    const consulta = simulados.obtenerPorCedula(cedula);

    // Act
    const evaluacion = evaluarCapacidad(consulta!.movimientos, reglas);

    // Assert
    expect(evaluacion).toEqual({
      resultado: 'acreditada',
      cuotaMaxima,
      mesesEvaluados: 3,
    });
  });

  it.each([
    ['independiente', '0000000002', 'cambian demasiado'],
    ['temporada', '0000000003', 'cambian demasiado'],
    ['datos incompletos', '0000000005', '2 de los 3 meses'],
  ])('manda a revisión el perfil %s', (_perfil, cedula, motivo) => {
    // Arrange
    const consulta = simulados.obtenerPorCedula(cedula);

    // Act
    const evaluacion = evaluarCapacidad(consulta!.movimientos, reglas);

    // Assert
    expect(evaluacion).toEqual({
      resultado: 'revision',
      motivo: expect.stringContaining(motivo) as string,
    });
  });
});

describe('evaluarCapacidad en los límites', () => {
  it('acepta una variación de 30 % y rechaza una mayor', () => {
    // Arrange: promedio 1000, diferencia 300 y 302
    const justo = sueldos(850, 1000, 1150);
    const pasado = sueldos(849, 1000, 1151);

    // Act
    const resultados = [justo, pasado].map(
      (movimientos) => evaluarCapacidad(movimientos, reglas).resultado,
    );

    // Assert
    expect(resultados).toEqual(['acreditada', 'revision']);
  });

  it('acredita cero cuando los gastos fijos superan los ingresos', () => {
    // Arrange
    const movimientos = [
      ...sueldos(400, 400, 400),
      movimiento('2026-09-05', 'egreso', 'vivienda', 1500),
    ];

    // Act
    const evaluacion = evaluarCapacidad(movimientos, reglas);

    // Assert
    expect(evaluacion).toMatchObject({
      resultado: 'acreditada',
      cuotaMaxima: 0,
    });
  });

  it('redondea la cuota hacia abajo al centavo', () => {
    // Arrange: 40 % × 333,33 = 133,332
    const movimientos = sueldos(333.33, 333.33, 333.33);

    // Act
    const evaluacion = evaluarCapacidad(movimientos, reglas);

    // Assert
    expect(evaluacion).toMatchObject({ cuotaMaxima: 133.33 });
  });

  it('no suma un ingreso duplicado', () => {
    // Arrange
    const repetido = {
      ...movimiento('2026-11-01', 'ingreso', 'sueldo', 1000),
      duplicado: true,
    };

    // Act
    const evaluacion = evaluarCapacidad(
      [...sueldos(1000, 1000, 1000), repetido],
      reglas,
    );

    // Assert
    expect(evaluacion).toMatchObject({ cuotaMaxima: 400 });
  });

  it('manda a revisión un movimiento sin categoría', () => {
    // Arrange
    const dudoso = {
      ...movimiento('2026-11-08', 'egreso', 'otro', 20),
      categoria: null,
    };

    // Act
    const evaluacion = evaluarCapacidad(
      [...sueldos(1000, 1000, 1000), dudoso],
      reglas,
    );

    // Assert
    expect(evaluacion).toEqual({
      resultado: 'revision',
      motivo: 'Hay movimientos sin categoría o sin descripción',
    });
  });

  it('usa los valores que recibe y no unos fijos', () => {
    // Act
    const evaluacion = evaluarCapacidad(sueldos(1000, 1000, 1000), {
      ...reglas,
      porcentajeCuotaMaxima: 25,
    });

    // Assert
    expect(evaluacion).toMatchObject({ cuotaMaxima: 250 });
  });
});

describe('variacion', () => {
  it.each([
    ['independiente', [1350, 720, 1100], 59.6],
    ['temporada', [450, 2100, 380], 176.1],
    ['sin ingresos', [0, 0, 0], 0],
  ])('calcula la de %s', (_caso, totales, esperada) => {
    // Act
    const resultado = variacion(totales);

    // Assert
    expect(resultado).toBeCloseTo(esperada, 1);
  });
});
