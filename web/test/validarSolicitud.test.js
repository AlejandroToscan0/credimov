import assert from 'node:assert/strict'
import test from 'node:test'
import { validarSolicitud } from '../src/validarSolicitud.js'

const solicitud = {
  cedula: '0000000000',
  nombres: 'Cliente',
  apellidos: 'De prueba',
  celular: '0000000000',
  correo: '',
  producto: 'Producto de prueba',
  precio: '1250',
  entrada: '0',
  plazo: '12',
}

test('acepta correo vacío y una entrada de cero', () => {
  // Act
  const errores = validarSolicitud(solicitud)

  // Assert
  assert.deepEqual(errores, {})
})

test('señala cada campo obligatorio vacío y rechaza espacios solos', () => {
  // Act
  const errores = validarSolicitud({ nombres: '   ' })

  // Assert
  assert.deepEqual(Object.keys(errores), ['cedula', 'nombres', 'apellidos', 'celular', 'producto', 'precio', 'entrada', 'plazo'])
})

test('señala importes, plazo y correo inválidos', () => {
  // Arrange
  const conErrores = { ...solicitud, precio: '0', entrada: '-1', plazo: '0', correo: 'sin-arroba' }

  // Act
  const campos = Object.keys(validarSolicitud(conErrores))
  const { entrada } = validarSolicitud({ ...solicitud, entrada: '1500' })

  // Assert
  assert.deepEqual(campos, ['precio', 'entrada', 'plazo', 'correo'])
  assert.equal(entrada, 'La entrada debe ser menor que el precio de venta.')
})
