import assert from 'node:assert/strict'
import test from 'node:test'
import { calcularPropuesta, explicarPropuesta, validarPropuesta } from '../src/propuesta.js'

const solicitud = { montoFinanciar: 1200, plazo: 12 }
const motivo = 'La cuota entra en la máxima'

test('calcula en centavos la cuota y lo que se paga aparte', () => {
  // Act
  const parcial = calcularPropuesta({ tipo: 'parcial', monto: '950', plazo: '12' }, solicitud)
  const completo = calcularPropuesta({ tipo: 'completo', monto: '', plazo: '12' }, solicitud)
  const ninguno = calcularPropuesta({ tipo: 'no_recomendado' }, solicitud)

  // Assert
  assert.deepEqual(parcial, { cuota: 7917, diferencia: 25000 })
  assert.deepEqual(completo, { cuota: 10000, diferencia: 0 })
  assert.deepEqual(ninguno, { cuota: null, diferencia: 120000 })
})

test('el motivo es obligatorio en los tres tipos', () => {
  for (const tipo of ['completo', 'parcial', 'no_recomendado']) {
    // Act
    const errores = validarPropuesta({ tipo, monto: '950', plazo: '12', motivo: '   corto   ' }, solicitud)

    // Assert
    assert.deepEqual(Object.keys(errores), ['motivo'])
  }
})

test('el crédito parcial debe ser menor que lo solicitado', () => {
  // Act
  const igual = validarPropuesta({ tipo: 'parcial', monto: '1200', plazo: '12', motivo }, solicitud)
  const vacio = validarPropuesta({ tipo: 'parcial', monto: '', plazo: '12', motivo }, solicitud)
  const correcto = validarPropuesta({ tipo: 'parcial', monto: '950', plazo: '12', motivo }, solicitud)

  // Assert
  assert.match(igual.monto, /Debe ser menor/)
  assert.ok(vacio.monto)
  assert.deepEqual(correcto, {})
})

test('explica la propuesta en palabras sencillas', () => {
  // Act
  const parcial = explicarPropuesta({ tipo: 'parcial', montoFinanciado: 950, cuota: 79.17, plazo: 12, diferencia: 250 })
  const negada = explicarPropuesta({ tipo: 'no_recomendado', montoFinanciado: 0, cuota: null, plazo: null, diferencia: 1200 })

  // Assert
  assert.match(parcial, /950,00 en 12 cuotas de .*79,17.*250,00 se pagan aparte/)
  assert.match(negada, /no se puede financiar/)
})
