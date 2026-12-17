import assert from 'node:assert/strict'
import test from 'node:test'
import { calcularMontos } from '../src/calculoSolicitud.js'

test('resta la entrada y divide el monto entre los meses sin intereses', () => {
  // Arrange
  const compra = { precio: '1250', entrada: '50', plazo: '12' }

  // Act
  const resultado = calcularMontos(compra)

  // Assert
  assert.deepEqual(resultado, { monto: 120000, cuota: 10000 })
})

test('acepta una entrada de cero y redondea la cuota al centavo', () => {
  // Arrange
  const compra = { precio: '100', entrada: '0', plazo: '3' }

  // Act
  const resultado = calcularMontos(compra)

  // Assert
  assert.deepEqual(resultado, { monto: 10000, cuota: 3333 })
})

test('conserva los centavos al restar importes con decimales', () => {
  // Arrange
  const compra = { precio: '1.10', entrada: '.20', plazo: '2' }

  // Act
  const resultado = calcularMontos(compra)

  // Assert
  assert.deepEqual(resultado, { monto: 90, cuota: 45 })
})

test('muestra el monto cuando aún falta el plazo o no es válido', () => {
  for (const plazo of ['', '0', '-2', '2.5']) {
    assert.deepEqual(calcularMontos({ precio: '50', entrada: '10', plazo }), { monto: 4000, cuota: null })
  }
})

test('omite resultados cuando falta un importe o la entrada supera el precio', () => {
  for (const entrada of ['', '50', '51', '-1', '1.234']) {
    assert.deepEqual(calcularMontos({ precio: '50', entrada, plazo: '2' }), { monto: null, cuota: null })
  }
})
