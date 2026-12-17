import type { MovimientoSimulado } from './movimientos-simulados.types';

function obtenerClaveDuplicado(movimiento: MovimientoSimulado): string | null {
  const referencia = movimiento.referenciaOperacion?.trim();
  if (referencia) {
    return `referencia:${referencia.toUpperCase()}:${movimiento.tipo}`;
  }

  const id = movimiento.id.trim();
  return id ? `id:${id}:${movimiento.tipo}` : null;
}

export function marcarDuplicados(
  movimientos: readonly MovimientoSimulado[],
): MovimientoSimulado[] {
  const primerosPorClave = new Map<string, string>();

  return movimientos.map((movimiento) => {
    const clave = obtenerClaveDuplicado(movimiento);
    const idOriginal = clave ? primerosPorClave.get(clave) : undefined;

    if (!clave || !idOriginal) {
      if (clave) primerosPorClave.set(clave, movimiento.id);
      return { ...movimiento, duplicado: false, duplicadoDe: null };
    }

    return { ...movimiento, duplicado: true, duplicadoDe: idOriginal };
  });
}

function normalizarTitular(identificacion?: string): string | null {
  const valor = identificacion?.trim();
  return valor ? valor.toUpperCase() : null;
}

export function esTransferenciaPropia(movimiento: MovimientoSimulado): boolean {
  const titularOrigen = normalizarTitular(
    movimiento.transferencia?.identificacionTitularOrigen,
  );
  const titularDestino = normalizarTitular(
    movimiento.transferencia?.identificacionTitularDestino,
  );

  return Boolean(
    titularOrigen && titularDestino && titularOrigen === titularDestino,
  );
}

export function separarTransferenciasPropias(
  movimientos: readonly MovimientoSimulado[],
): {
  movimientosConsiderados: MovimientoSimulado[];
  transferenciasPropias: MovimientoSimulado[];
} {
  const movimientosConsiderados: MovimientoSimulado[] = [];
  const transferenciasPropias: MovimientoSimulado[] = [];

  for (const movimiento of movimientos) {
    if (esTransferenciaPropia(movimiento)) {
      transferenciasPropias.push(movimiento);
    } else {
      movimientosConsiderados.push(movimiento);
    }
  }

  return { movimientosConsiderados, transferenciasPropias };
}
