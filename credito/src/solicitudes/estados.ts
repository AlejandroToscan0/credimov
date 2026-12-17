// Estados según el DER
export const SOLICITUD = {
  PENDIENTE: 'pendiente_autorizacion',
  AUTORIZADA: 'autorizada',
  SIN_AUTORIZACION: 'sin_autorizacion',
  EN_REVISION: 'en_revision',
  CON_PROPUESTA: 'con_propuesta',
  VENTA_CREDITO: 'venta_credito',
  PAGO_HABITUAL: 'pago_habitual',
  DESISTIDA: 'desistida',
} as const;

export const AUTORIZACION = {
  PENDIENTE: 'pendiente',
  AUTORIZADA: 'autorizada',
  NEGADA: 'negada',
  REVOCADA: 'revocada',
  CERRADA: 'cerrada',
} as const;

export const ACREDITACION = {
  VIGENTE: 'vigente',
  USADA: 'usada',
  REVOCADA: 'revocada',
  VENCIDA: 'vencida',
} as const;

export const DECISION = {
  ACEPTADA: 'aceptada',
  RECHAZADA: 'rechazada',
} as const;
