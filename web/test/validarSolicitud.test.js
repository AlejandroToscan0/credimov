import assert from 'node:assert/strict'
import test from 'node:test'
import { validarSolicitud } from '../src/validarSolicitud.js'

const solicitud = {
  cedula: '0000000000',
  nombres: 'Cliente',
  apellidos: 'De prueba',
  telefono: '0000000000',
  correo: '',
  producto: 'Producto de prueba',
  precio: '1250',
  entrada: '0',
  plazo: '12',
}

test('acepta correo vacío y una entrada de cero', () => {
  assert.deepEqual(validarSolicitud(solicitud), {})
})

test('señala cada campo obligatorio vacío y rechaza espacios solos', () => {
  const errores = validarSolicitud({ nombres: '   ' })
  assert.deepEqual(Object.keys(errores), ['cedula', 'nombres', 'apellidos', 'telefono', 'producto', 'precio', 'entrada', 'plazo'])
})

test('señala importes, plazo y correo inválidos', () => {
  assert.deepEqual(Object.keys(validarSolicitud({ ...solicitud, precio: '0', entrada: '-1', plazo: '0', correo: 'sin-arroba' })), [
    'precio', 'entrada', 'plazo', 'correo',
  ])
  assert.equal(validarSolicitud({ ...solicitud, entrada: '1500' }).entrada, 'La entrada debe ser menor que el precio de venta.')
})
