// Los cinco pasos del proceso y en cuál va una solicitud
export const PASOS = ['Solicitud', 'Autorización', 'QR firmado', 'Propuesta', 'Respuesta y venta']

const CLIENTE = 'Le toca al cliente'
const TU_TURNO = 'Te toca a ti'

// tono: espera (falta alguien), bien (terminó), info (se cerró sin crédito) o alto (se detuvo)
export function leerRecorrido({ estado, propuesta, qrLeido = false, rol }) {
  const asesor = rol === 'asesor' ? TU_TURNO : 'Le toca al asesor'
  const responsable = rol === 'responsableCredito' ? TU_TURNO : 'Le toca al responsable de crédito'

  switch (estado) {
    case 'pendiente_autorizacion':
      return { paso: 1, tono: 'espera', titulo: CLIENTE, detalle: 'La solicitud ya llegó a su banco. Tiene que entrar desde su celular y decidir si autoriza.' }
    case 'autorizada':
      return qrLeido
        ? { paso: 3, tono: 'espera', titulo: responsable, detalle: 'El QR ya fue leído. Falta registrar la propuesta.' }
        : { paso: 2, tono: 'espera', titulo: responsable, detalle: 'El cliente autorizó y ya tiene su QR en el celular. Falta leerlo y registrar la propuesta.' }
    case 'con_propuesta':
      if (propuesta?.tipo === 'no_recomendado') {
        return { paso: 4, tono: 'espera', titulo: asesor, detalle: 'No se recomienda el crédito. Puede registrar la venta con pago habitual.' }
      }
      if (propuesta?.decision === 'aceptada') {
        return { paso: 4, tono: 'espera', titulo: asesor, detalle: 'El cliente aceptó. Falta registrar la venta.' }
      }
      if (propuesta?.decision === 'rechazada') {
        return { paso: 4, tono: 'espera', titulo: asesor, detalle: 'El cliente no aceptó el crédito. Puede pagar con las formas habituales.' }
      }
      return { paso: 4, tono: 'espera', titulo: CLIENTE, detalle: 'La propuesta ya está en su celular. Falta que la acepte o la rechace.' }
    case 'venta_credito':
      return { paso: PASOS.length, tono: 'bien', titulo: 'Venta a crédito registrada', detalle: 'La solicitud está cerrada.' }
    case 'pago_habitual':
      return { paso: 4, tono: 'info', titulo: 'Venta con pago habitual registrada', detalle: 'La solicitud está cerrada.' }
    case 'desistida':
      return { paso: 4, tono: 'info', titulo: 'El cliente desistió de la compra', detalle: 'La solicitud está cerrada.' }
    case 'sin_autorizacion':
      return { paso: 1, tono: 'alto', titulo: 'El cliente no autorizó la revisión', detalle: 'Puede pagar con las formas habituales.' }
    case 'en_revision':
      return { paso: 2, tono: 'alto', titulo: 'Los datos no alcanzan para evaluar', detalle: 'No es un crédito negado. El cliente puede pagar con las formas habituales.' }
    default:
      return { paso: 0, tono: 'info', titulo: 'Solicitud registrada', detalle: '' }
  }
}

// Cómo se ve cada paso frente al actual
export function situacion(indice, { paso, tono }) {
  if (indice < paso) return 'hecho'
  if (indice > paso) return 'falta'
  return tono === 'espera' ? 'actual' : 'detenido'
}
