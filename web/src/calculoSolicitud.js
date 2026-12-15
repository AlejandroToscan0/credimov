export function leerCentavos(valor = '') {
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(valor)) return null

  const [entero, decimal = ''] = valor.split('.')
  const centavos = Number(entero + decimal.padEnd(2, '0'))
  return Number.isSafeInteger(centavos) ? centavos : null
}

export function leerPlazo(valor = '') {
  const meses = Number(valor)
  return /^\d+$/.test(valor) && Number.isSafeInteger(meses) && meses > 0 ? meses : null
}

export function calcularMontos({ precio, entrada, plazo }) {
  const precioCentavos = leerCentavos(precio)
  const entradaCentavos = leerCentavos(entrada)
  const meses = leerPlazo(plazo)

  if (precioCentavos === null || precioCentavos === 0 || entradaCentavos === null || entradaCentavos >= precioCentavos) {
    return { monto: null, cuota: null }
  }

  const monto = precioCentavos - entradaCentavos
  return { monto, cuota: meses === null ? null : Math.round(monto / meses) }
}
