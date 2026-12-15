import type { MovimientoSimulado } from './movimientos-simulados.types';

function obtenerClaveDuplicado(movimiento: MovimientoSimulado): string | null {
  const referencia = movimiento.referenciaOperacion?.trim();
  if (referencia) return `referencia:${referencia.toUpperCase()}`;

  const id = movimiento.id.trim();
  return id ? `id:${id}` : null;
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
