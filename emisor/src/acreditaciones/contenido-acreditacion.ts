// RN-06: el QR lleva solo estos cinco datos más la firma.
// Formato: CREDIMOV|ACRED|codigo,solicitud,cuota,meses,vencimiento.firma
export const PREFIJO_ACREDITACION = 'CREDIMOV|ACRED|';

export interface DatosAcreditacion {
  codigo: string;
  numeroSolicitud: string;
  cuotaMaxima: number;
  mesesEvaluados: number;
  venceEn: Date;
}

// Este texto es el que firma el emisor, tiene que salir idéntico en los dos lados
export function textoFirmado(datos: DatosAcreditacion): string {
  return [
    datos.codigo,
    datos.numeroSolicitud,
    datos.cuotaMaxima.toFixed(2),
    datos.mesesEvaluados,
    datos.venceEn.toISOString().replace(/\.\d{3}Z$/, 'Z'),
  ].join(',');
}

export function armarContenido(datos: DatosAcreditacion, firma: string) {
  return `${PREFIJO_ACREDITACION}${textoFirmado(datos)}.${firma}`;
}
