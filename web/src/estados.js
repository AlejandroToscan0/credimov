// Nombres de los estados como se leen en pantalla
const solicitud = {
  pendiente_autorizacion: 'Esperando al cliente',
  autorizada: 'Autorizada',
  sin_autorizacion: 'Sin autorización',
  en_revision: 'En revisión',
  con_propuesta: 'Con propuesta',
  venta_credito: 'Venta a crédito',
  pago_habitual: 'Pago habitual',
  desistida: 'Desistida',
}

const cuenta = { pendiente: 'Pendiente', activa: 'Activa', deshabilitada: 'Deshabilitada' }

const rol = { asesor: 'Asesor comercial', responsableCredito: 'Responsable de crédito', administrador: 'Administrador' }

export const nombreEstado = (estado) => solicitud[estado] ?? estado
export const nombreEstadoCuenta = (estado) => cuenta[estado] ?? estado
export const nombreRol = (nombre) => rol[nombre] ?? 'Sin rol'

const TONOS = {
  pendiente_autorizacion: 'espera',
  autorizada: 'espera',
  con_propuesta: 'espera',
  venta_credito: 'bien',
  sin_autorizacion: 'alto',
  en_revision: 'alto',
  pendiente: 'espera',
  activa: 'bien',
  deshabilitada: 'alto',
}

export const tonoEstado = (estado) => TONOS[estado] ?? 'info'
