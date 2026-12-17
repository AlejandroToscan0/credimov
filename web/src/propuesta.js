import { leerCentavos, leerPlazo } from './calculoSolicitud.js'
import { moneda } from './moneda.js'

export const TIPOS = [
  { valor: 'completo', nombre: 'Crédito completo' },
  { valor: 'parcial', nombre: 'Crédito parcial' },
  { valor: 'no_recomendado', nombre: 'Crédito no recomendado' },
]

export const FORMAS_PAGO = [
  { valor: 'efectivo', nombre: 'Efectivo' },
  { valor: 'tarjeta', nombre: 'Tarjeta' },
  { valor: 'transferencia', nombre: 'Transferencia' },
]

export const MOTIVO_MINIMO = 15

export const nombreTipo = (tipo) => TIPOS.find(({ valor }) => valor === tipo)?.nombre ?? tipo

// RF-10: el resultado como se lo diría el asesor al cliente
export function explicarPropuesta({ tipo, montoFinanciado, cuota, plazo, diferencia }) {
  if (tipo === 'no_recomendado') {
    return 'Esta vez no se puede financiar la compra. El cliente puede pagar en efectivo, con tarjeta o por transferencia.'
  }
  const credito = `El almacén puede financiar ${moneda.format(montoFinanciado)} en ${plazo} cuotas de ${moneda.format(cuota)}.`
  return diferencia > 0 ? `${credito} Los otros ${moneda.format(diferencia)} se pagan aparte.` : credito
}

export function explicarSugerencia({ tipo, monto }) {
  if (tipo === 'completo') return 'La cuota pedida entra en la cuota máxima.'
  if (tipo === 'parcial') return `La cuota pedida pasa la máxima, pero alcanza para financiar ${moneda.format(monto)}.`
  return 'La cuota máxima cubre muy poco de la cuota pedida.'
}

// Cuentas en centavos, igual que la API. Es null mientras falte un dato.
export function calcularPropuesta({ tipo, monto, plazo }, solicitud) {
  const solicitado = Math.round(solicitud.montoFinanciar * 100)
  if (tipo === 'no_recomendado') return { cuota: null, diferencia: solicitado }
  const financiado = tipo === 'completo' ? solicitado : leerCentavos(monto)
  const meses = leerPlazo(plazo)
  return {
    cuota: financiado && meses ? Math.round(financiado / meses) : null,
    diferencia: financiado === null ? null : solicitado - financiado,
  }
}

export function validarPropuesta(valores, solicitud) {
  const errores = {}
  if (valores.tipo === 'parcial') {
    const monto = leerCentavos(valores.monto)
    if (!monto) errores.monto = 'Ingresa un monto mayor a cero con hasta dos decimales.'
    else if (monto >= Math.round(solicitud.montoFinanciar * 100)) {
      errores.monto = `Debe ser menor que ${moneda.format(solicitud.montoFinanciar)}.`
    }
  }
  if (valores.tipo !== 'no_recomendado') {
    const plazo = leerPlazo(valores.plazo)
    if (plazo === null || plazo > 120) errores.plazo = 'Ingresa de 1 a 120 meses.'
  }
  if ((valores.motivo ?? '').trim().length < MOTIVO_MINIMO) {
    errores.motivo = `Escribe el motivo, mínimo ${MOTIVO_MINIMO} caracteres.`
  }
  return errores
}
