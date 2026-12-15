import { leerCentavos, leerPlazo } from './calculoSolicitud.js'

const mensajesRequeridos = {
  cedula: 'Ingresa la cédula.',
  nombres: 'Ingresa los nombres.',
  apellidos: 'Ingresa los apellidos.',
  telefono: 'Ingresa el teléfono.',
  producto: 'Ingresa el producto.',
  precio: 'Ingresa el precio de venta.',
  entrada: 'Ingresa la entrada. Si no hay entrada, escribe 0.',
  plazo: 'Ingresa el plazo en meses.',
}

export function validarSolicitud(valores) {
  const errores = {}
  for (const [campo, mensaje] of Object.entries(mensajesRequeridos)) {
    if (!valores[campo]?.trim()) errores[campo] = mensaje
  }
  if (!errores.cedula && !/^\d{10}$/.test(valores.cedula.trim())) errores.cedula = 'Ingresa una cédula de 10 dígitos.'

  const precio = leerCentavos(valores.precio)
  const entrada = leerCentavos(valores.entrada)
  if (!errores.precio && (precio === null || precio === 0)) {
    errores.precio = 'Ingresa un precio mayor a cero con hasta dos decimales.'
  }
  if (!errores.entrada && entrada === null) {
    errores.entrada = 'Ingresa una entrada de cero o más con hasta dos decimales.'
  }
  if (!errores.precio && !errores.entrada && entrada >= precio) {
    errores.entrada = 'La entrada debe ser menor que el precio de venta.'
  }
  if (!errores.plazo && leerPlazo(valores.plazo) === null) {
    errores.plazo = 'Ingresa un número entero de meses mayor que cero.'
  }

  const correo = valores.correo?.trim()
  if (correo && !/^[^\s@]+@[^\s@]+$/.test(correo)) {
    errores.correo = 'Revisa el formato del correo.'
  }

  return errores
}
