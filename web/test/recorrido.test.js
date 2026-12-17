import assert from 'node:assert/strict'
import test from 'node:test'
import { leerRecorrido, PASOS, situacion } from '../src/recorrido.js'

const pasos = (datos) => {
  const avance = leerRecorrido(datos)
  return PASOS.map((_, indice) => situacion(indice, avance))
}

test('el recorrido marca el paso en curso y a quién le toca', () => {
  assert.deepEqual(pasos({ estado: 'pendiente_autorizacion' }), ['hecho', 'actual', 'falta', 'falta', 'falta'])
  assert.equal(leerRecorrido({ estado: 'autorizada', rol: 'asesor' }).titulo, 'Le toca al responsable de crédito')
  assert.equal(leerRecorrido({ estado: 'autorizada', rol: 'responsableCredito' }).titulo, 'Te toca a ti')
})

test('con el QR leído ya solo falta la propuesta', () => {
  assert.deepEqual(pasos({ estado: 'autorizada', qrLeido: true }), ['hecho', 'hecho', 'hecho', 'actual', 'falta'])
})

test('después de la propuesta el turno depende de la decisión del cliente', () => {
  const titulo = (propuesta) => leerRecorrido({ estado: 'con_propuesta', propuesta, rol: 'asesor' }).titulo
  assert.equal(titulo({ tipo: 'parcial', decision: null }), 'Le toca al cliente')
  assert.equal(titulo({ tipo: 'parcial', decision: 'aceptada' }), 'Te toca a ti')
  assert.equal(titulo({ tipo: 'no_recomendado', decision: null }), 'Te toca a ti')
})

test('una venta a crédito completa todos los pasos y una sin autorización se detiene', () => {
  assert.ok(pasos({ estado: 'venta_credito' }).every((paso) => paso === 'hecho'))
  assert.deepEqual(pasos({ estado: 'sin_autorizacion' }), ['hecho', 'detenido', 'falta', 'falta', 'falta'])
})
