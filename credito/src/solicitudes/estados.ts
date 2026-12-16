// Estados de la solicitud según el DER
export const SOLICITUD = {
  PENDIENTE: 'pendiente_autorizacion',
  AUTORIZADA: 'autorizada',
  SIN_AUTORIZACION: 'sin_autorizacion',
  EN_REVISION: 'en_revision',
} as const;

export const AUTORIZACION = {
  PENDIENTE: 'pendiente',
  AUTORIZADA: 'autorizada',
  NEGADA: 'negada',
} as const;
