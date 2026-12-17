import assert from 'node:assert/strict'
import test from 'node:test'
import { vigilarInactividad } from '../src/inactividad.js'

const MINUTO = 60_000

function preparar(contexto) {
  contexto.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const objetivo = new globalThis.EventTarget()
  const alVencer = contexto.mock.fn()
  const detener = vigilarInactividad(alVencer, { objetivo, limiteMs: 15 * MINUTO })
  return { objetivo, alVencer, detener, reloj: contexto.mock.timers }
}

test('cierra la sesión a los 15 minutos sin actividad', (contexto) => {
  // Arrange
  const { alVencer, reloj } = preparar(contexto)

  // Act
  reloj.tick(15 * MINUTO - 1)
  const antes = alVencer.mock.callCount()
  reloj.tick(1)

  // Assert
  assert.equal(antes, 0)
  assert.equal(alVencer.mock.callCount(), 1)
})

test('empieza a contar otra vez cuando hay actividad', (contexto) => {
  // Arrange
  const { objetivo, alVencer, reloj } = preparar(contexto)

  // Act
  reloj.tick(10 * MINUTO)
  objetivo.dispatchEvent(new globalThis.Event('keydown'))
  reloj.tick(14 * MINUTO)
  const conActividad = alVencer.mock.callCount()
  reloj.tick(MINUTO)

  // Assert
  assert.equal(conActividad, 0)
  assert.equal(alVencer.mock.callCount(), 1)
})

test('un movimiento después de suspender la computadora no revive la sesión', (contexto) => {
  // Arrange
  const { objetivo, alVencer, reloj } = preparar(contexto)

  // Act: pasa una hora sin que el temporizador llegue a correr
  reloj.setTime(60 * MINUTO)
  objetivo.dispatchEvent(new globalThis.Event('pointermove'))

  // Assert
  assert.equal(alVencer.mock.callCount(), 1)
})

test('deja de vigilar cuando se cierra la sesión', (contexto) => {
  // Arrange
  const { alVencer, detener, reloj } = preparar(contexto)

  // Act
  detener()
  reloj.tick(60 * MINUTO)

  // Assert
  assert.equal(alVencer.mock.callCount(), 0)
})

test('avisa un minuto antes y quita el aviso si la persona sigue', (contexto) => {
  // Arrange
  contexto.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const objetivo = new globalThis.EventTarget()
  const alVencer = contexto.mock.fn()
  const avisos = []
  vigilarInactividad(alVencer, { objetivo, limiteMs: 15 * MINUTO, alAvisar: (hay) => avisos.push(hay) })

  // Act
  contexto.mock.timers.tick(14 * MINUTO)
  objetivo.dispatchEvent(new globalThis.Event('pointermove'))
  contexto.mock.timers.tick(13 * MINUTO)

  // Assert
  assert.deepEqual(avisos, [true, false])
  assert.equal(alVencer.mock.callCount(), 0)
  contexto.mock.timers.tick(MINUTO)
  assert.deepEqual(avisos, [true, false, true])
  contexto.mock.timers.tick(MINUTO)
  assert.equal(alVencer.mock.callCount(), 1)
})
