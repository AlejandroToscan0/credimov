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

const FORMATO =
  /^CREDIMOV\|ACRED\|((AC-[0-9A-F]{12}),(SOL-\d{6,}),\d+\.\d{2},\d+,[^,.|]+)\.([A-Za-z0-9_-]+)$/;

// Separa lo que se leyó del QR. Los datos no valen hasta comprobar la firma.
export function leerContenido(contenido: string) {
  const partes = FORMATO.exec(contenido.trim());
  if (!partes) return null;
  const [, texto, codigo, numeroSolicitud, firma] = partes;
  return { texto, codigo, numeroSolicitud, firma };
}
