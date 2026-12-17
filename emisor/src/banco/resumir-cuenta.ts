import {
  Clasificacion,
  clasificarMovimientos,
} from '../evaluacion/clasificar-movimientos';
import { promediosMensuales } from '../evaluacion/evaluar-capacidad';
import type { ConsultaMovimientosSimulados } from '../movimientos/movimientos-simulados.types';
import type { CuentaSimulada } from './cuentas-simuladas';

export interface MovimientoCuenta {
  id: string;
  fecha: string;
  tipo: 'ingreso' | 'egreso';
  descripcion: string | null;
  monto: number;
  // Por qué cuenta o no cuenta para calcular la cuota máxima
  uso: Clasificacion | 'cuenta_propia';
}

// Lo que el cliente ve de su cuenta. Solo sale por el portal del banco, al
// almacén nunca le llega.
export function resumirCuenta(
  cuenta: CuentaSimulada,
  consulta: ConsultaMovimientosSimulados,
) {
  const clasificados = clasificarMovimientos(consulta.movimientos);
  const movimientos: MovimientoCuenta[] = [
    ...clasificados.map((movimiento) => ({
      ...movimiento,
      uso: movimiento.clasificacion,
    })),
    ...consulta.transferenciasPropias.map((movimiento) => ({
      ...movimiento,
      uso: 'cuenta_propia' as const,
    })),
  ]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map(({ id, fecha, tipo, descripcion, monto, uso }) => ({
      id,
      fecha,
      tipo,
      descripcion,
      monto,
      uso,
    }));

  return {
    titular: cuenta.titular,
    numero: cuenta.numero,
    saldo: calcularSaldo(cuenta.saldoInicial, movimientos),
    promedios: promediosMensuales(consulta.movimientos),
    movimientos,
  };
}

// Un movimiento repetido es el mismo registrado dos veces, no mueve el saldo
function calcularSaldo(
  inicial: number,
  movimientos: readonly MovimientoCuenta[],
): number {
  const centavos = movimientos
    .filter(({ uso }) => uso !== 'duplicado')
    .reduce(
      (total, { tipo, monto }) =>
        total + Math.round(monto * 100) * (tipo === 'ingreso' ? 1 : -1),
      Math.round(inicial * 100),
    );
  return centavos / 100;
}
