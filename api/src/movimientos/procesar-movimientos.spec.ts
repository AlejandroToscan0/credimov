import type { MovimientoSimulado } from './movimientos-simulados.types';
import { marcarDuplicados } from './procesar-movimientos';

function movimiento(
  id: string,
  referenciaOperacion?: string,
): MovimientoSimulado {
  return {
    id,
    referenciaOperacion,
    fecha: '2026-12-01T00:00:00.000Z',
    tipo: 'ingreso',
    categoria: 'sueldo',
    descripcion: 'Movimiento ficticio',
    monto: 500,
    duplicado: false,
    duplicadoDe: null,
  };
}

describe('marcarDuplicados', () => {
  it('marca una referencia repetida y conserva las dos entradas', () => {
    // Arrange
    const movimientos = [
      movimiento('mov-1', 'operacion-100'),
      movimiento('mov-2', ' OPERACION-100 '),
    ];

    // Act
    const resultado = marcarDuplicados(movimientos);

    // Assert
    expect(resultado).toHaveLength(2);
    expect(resultado[0]).toMatchObject({
      id: 'mov-1',
      duplicado: false,
      duplicadoDe: null,
    });
    expect(resultado[1]).toMatchObject({
      id: 'mov-2',
      monto: 500,
      duplicado: true,
      duplicadoDe: 'mov-1',
    });
  });

  it('usa un identificador repetido cuando no hay referencia bancaria', () => {
    // Arrange
    const movimientos = [movimiento('mov-1'), movimiento('mov-1')];

    // Act
    const resultado = marcarDuplicados(movimientos);

    // Assert
    expect(resultado[0].duplicado).toBe(false);
    expect(resultado[1]).toMatchObject({
      duplicado: true,
      duplicadoDe: 'mov-1',
    });
  });

  it('no infiere duplicados solo por fecha, descripción y monto iguales', () => {
    // Arrange
    const movimientos = [movimiento('mov-1'), movimiento('mov-2')];

    // Act
    const resultado = marcarDuplicados(movimientos);

    // Assert
    expect(resultado.every((item) => !item.duplicado)).toBe(true);
    expect(resultado.map((item) => item.id)).toEqual(['mov-1', 'mov-2']);
  });
});
