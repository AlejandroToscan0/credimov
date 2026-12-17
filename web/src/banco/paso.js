// Qué le toca al cliente en cada solicitud. Es el mismo orden que usa la app.
export function pasoDe({ solicitud, autorizacion, contenidoQr, propuesta }) {
  if (['venta_credito', 'pago_habitual', 'desistida'].includes(solicitud.estado)) return 'cerrada'
  if (propuesta?.decision) return propuesta.decision
  if (propuesta?.tipo === 'no_recomendado') return 'no_recomendado'
  if (propuesta) return 'decidir'
  if (solicitud.estado === 'sin_autorizacion') return 'sin_autorizacion'
  if (autorizacion.estado === 'vencida') return 'vencida'
  if (autorizacion.estado === 'pendiente') return 'autorizar'
  if (solicitud.estado === 'en_revision') return 'en_revision'
  return contenidoQr ? 'mostrar_qr' : 'esperar'
}

// etiqueta: lo que se lee en la lista. te_toca: el cliente tiene algo que hacer.
export const PASOS_CLIENTE = {
  autorizar: { etiqueta: 'Falta tu autorización', tono: 'espera', teToca: true },
  mostrar_qr: { etiqueta: 'Muestra tu QR', tono: 'espera', teToca: true },
  esperar: { etiqueta: 'Esperando la propuesta', tono: 'info' },
  decidir: { etiqueta: 'Falta tu respuesta', tono: 'espera', teToca: true },
  en_revision: { etiqueta: 'En revisión', tono: 'info' },
  aceptada: { etiqueta: 'Aceptaste el crédito', tono: 'bien' },
  rechazada: { etiqueta: 'No aceptaste el crédito', tono: 'info' },
  no_recomendado: { etiqueta: 'No recomendado', tono: 'info' },
  sin_autorizacion: { etiqueta: 'Sin autorización', tono: 'info' },
  vencida: { etiqueta: 'Se venció', tono: 'alto' },
  cerrada: { etiqueta: 'Cerrada', tono: 'bien' },
}

// RF-04: solo antes de la propuesta
export const puedeRetirar = (paso) => ['mostrar_qr', 'esperar', 'en_revision'].includes(paso)
