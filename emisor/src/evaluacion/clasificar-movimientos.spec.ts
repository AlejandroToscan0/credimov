import type { MovimientoSimulado } from '../movimientos/movimientos-simulados.types';
import { clasificarMovimientos } from './clasificar-movimientos';

const criterios = {
  mesesIngresoRecurrente: 2,
  categoriasGastoFijo: ['vivienda', 'servicios'],
};

function movimiento(
  fecha: string,
  categoria: string | null,
  extra: Partial<MovimientoSimulado> = {},
): MovimientoSimulado {
  return {
    id: `${categoria}-${fecha}`,
    fecha: `${fecha}T00:00:00.000Z`,
    tipo: 'ingreso',
    categoria,
    descripcion: 'Movimiento ficticio',
    monto: 500,
    duplicado: false,
    duplicadoDe: null,
    ...extra,
  };
}

function clases(movimientos: MovimientoSimulado[]) {
  return clasificarMovimientos(movimientos, criterios).map(
    (item) => item.clasificacion,
  );
}

describe('clasificarMovimientos', () => {
  it('toma como recurrente el ingreso que se repite en dos meses', () => {
    // Arrange
    const movimientos = [
      movimiento('2026-11-01', 'sueldo'),
      movimiento('2026-12-01', 'sueldo'),
    ];

    // Act
    const resultado = clases(movimientos);

    // Assert
    expect(resultado).toEqual(['ingreso_recurrente', 'ingreso_recurrente']);
  });

  it('no toma como recurrente dos ingresos del mismo mes', () => {
    // Arrange
    const movimientos = [
      movimiento('2026-12-01', 'regalo'),
      movimiento('2026-12-10', 'regalo'),
    ];

    // Act
    const resultado = clases(movimientos);

    // Assert
    expect(resultado).toEqual(['otro', 'otro']);
  });

  it('deja como otro el ingreso sin categoría', () => {
    // Arrange
    const movimientos = [
      movimiento('2026-11-01', null),
      movimiento('2026-12-01', null),
    ];

    // Act
    const resultado = clases(movimientos);

    // Assert
    expect(resultado).toEqual(['otro', 'otro']);
  });

  it('separa los gastos fijos de los demás gastos', () => {
    // Arrange
    const movimientos = [
      movimiento('2026-12-03', 'vivienda', { tipo: 'egreso' }),
      movimiento('2026-12-09', 'alimentacion', { tipo: 'egreso' }),
      movimiento('2026-12-10', null, { tipo: 'egreso' }),
    ];

    // Act
    const resultado = clases(movimientos);

    // Assert
    expect(resultado).toEqual(['gasto_fijo', 'otro', 'otro']);
  });

  it('no toma un ingreso como gasto fijo aunque la categoría coincida', () => {
    // Arrange
    const movimientos = [movimiento('2026-12-02', 'servicios')];

    // Act
    const resultado = clases(movimientos);

    // Assert
    expect(resultado).toEqual(['otro']);
  });

  it('no cuenta un duplicado ni lo usa para completar los meses', () => {
    // Arrange
    const movimientos = [
      movimiento('2026-11-01', 'sueldo'),
      movimiento('2026-12-01', 'sueldo', { duplicado: true }),
    ];

    // Act
    const resultado = clases(movimientos);

    // Assert
    expect(resultado).toEqual(['otro', 'duplicado']);
  });
});
