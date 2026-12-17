import type { MovimientoSimulado } from './movimientos-simulados.types';
import {
  marcarDuplicados,
  separarTransferenciasPropias,
} from './procesar-movimientos';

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

  it('no confunde los lados ingreso y egreso de una transferencia', () => {
    // Arrange
    const ingreso = movimiento('transferencia-ingreso', 'transferencia-100');
    const egreso = movimiento('transferencia-egreso', 'transferencia-100');
    egreso.tipo = 'egreso';

    // Act
    const resultado = marcarDuplicados([ingreso, egreso]);

    // Assert
    expect(resultado.map((item) => item.duplicado)).toEqual([false, false]);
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

describe('separarTransferenciasPropias', () => {
  it('separa una transferencia cuando ambos titulares explícitos coinciden', () => {
    // Arrange
    const propia = movimiento('transferencia-1');
    propia.transferencia = {
      identificacionTitularOrigen: 'cliente-ficticio-1',
      identificacionTitularDestino: ' CLIENTE-FICTICIO-1 ',
    };
    const ingreso = movimiento('ingreso-1');

    // Act
    const resultado = separarTransferenciasPropias([propia, ingreso]);

    // Assert
    expect(resultado.movimientosConsiderados).toEqual([ingreso]);
    expect(resultado.transferenciasPropias).toEqual([propia]);
  });

  it('conserva transferencias entre titulares distintos', () => {
    // Arrange
    const movimientoEntrePersonas = movimiento('transferencia-1');
    movimientoEntrePersonas.transferencia = {
      identificacionTitularOrigen: 'cliente-ficticio-1',
      identificacionTitularDestino: 'cliente-ficticio-2',
    };

    // Act
    const resultado = separarTransferenciasPropias([movimientoEntrePersonas]);

    // Assert
    expect(resultado.movimientosConsiderados).toEqual([
      movimientoEntrePersonas,
    ]);
    expect(resultado.transferenciasPropias).toEqual([]);
  });

  it('no infiere titularidad propia por la descripción ni con un solo titular', () => {
    // Arrange
    const sinMetadatos = movimiento('transferencia-1');
    sinMetadatos.descripcion = 'Transferencia entre cuentas propias';
    const incompleta = movimiento('transferencia-2');
    incompleta.transferencia = {
      identificacionTitularOrigen: 'cliente-ficticio-1',
    };

    // Act
    const resultado = separarTransferenciasPropias([sinMetadatos, incompleta]);

    // Assert
    expect(resultado.movimientosConsiderados).toEqual([
      sinMetadatos,
      incompleta,
    ]);
    expect(resultado.transferenciasPropias).toEqual([]);
  });
});
