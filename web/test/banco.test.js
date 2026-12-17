import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { PASOS_CLIENTE, pasoDe, puedeRetirar } from '../src/banco/paso.js'

let servidor
let banco

before(async () => {
  servidor = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  banco = await servidor.ssrLoadModule('/src/banco/Banco.jsx')
})
after(() => servidor.close())

const vista = (cambios = {}) => ({
  id: 's-1',
  solicitud: { numero: 'SOL-000001', producto: 'Refrigeradora', precio: 1250, entrada: 50, montoFinanciar: 1200, plazo: 12, cuotaPedida: 100, estado: 'pendiente_autorizacion' },
  texto: { titulo: 'Autorización para revisar tus movimientos', parrafos: ['Sirve solo para esta solicitud.'] },
  autorizacion: { estado: 'pendiente', venceEn: '2026-12-18T10:00:00Z' },
  contenidoQr: null,
  propuesta: null,
  ...cambios,
})
const cuenta = {
  titular: 'María Vera',
  numero: '2200000004',
  saldo: 230,
  promedios: { ingresos: 420, gastosFijos: 220, meses: 3 },
  movimientos: [{ id: 'm-1', fecha: '2026-11-01T00:00:00.000Z', tipo: 'ingreso', descripcion: null, monto: 420, uso: 'ingreso_recurrente' }],
}
const almacen = (solicitudes) => ({ porcentajeCuotaMaxima: 40, capacidad: { resultado: 'acreditada', cuotaMaxima: 80, mesesEvaluados: 3 }, solicitudes })
const mostrar = (props) => renderToStaticMarkup(createElement(banco.PortalBanco, { cuenta, acciones: {}, ...props }))

test('cada estado de la solicitud lleva a un paso del cliente', () => {
  const con = (estado, resto = {}) => pasoDe(vista({ solicitud: { estado }, autorizacion: { estado: 'autorizada' }, ...resto }))
  const propuesta = { tipo: 'parcial', decision: null }

  assert.equal(pasoDe(vista()), 'autorizar')
  assert.equal(pasoDe(vista({ autorizacion: { estado: 'vencida' } })), 'vencida')
  assert.equal(con('autorizada', { contenidoQr: 'qr' }), 'mostrar_qr')
  assert.equal(con('autorizada'), 'esperar')
  assert.equal(con('en_revision'), 'en_revision')
  assert.equal(con('con_propuesta', { propuesta }), 'decidir')
  assert.equal(con('con_propuesta', { propuesta: { ...propuesta, decision: 'aceptada' } }), 'aceptada')
  assert.equal(con('con_propuesta', { propuesta: { tipo: 'no_recomendado', decision: null } }), 'no_recomendado')
  assert.equal(con('venta_credito', { propuesta: { ...propuesta, decision: 'aceptada' } }), 'cerrada')
  assert.ok(puedeRetirar('mostrar_qr') && !puedeRetirar('decidir'))
  assert.ok(PASOS_CLIENTE.autorizar.teToca && !PASOS_CLIENTE.cerrada.teToca)
})

test('el inicio del banco muestra el saldo, la cuota máxima y la solicitud por responder', () => {
  const html = mostrar({ almacen: almacen([vista()]) })

  assert.match(html, /230,00/)
  assert.match(html, /Cuota máxima, el 40 %<\/dt><dd>[^<]*80,00/)
  assert.match(html, /Falta tu autorización/)
  assert.match(html, /Sin descripción/)
})

test('con datos que no alcanzan explica el motivo y no muestra una cuota', () => {
  const html = mostrar({ almacen: { ...almacen([]), capacidad: { resultado: 'revision', motivo: 'Solo hay movimientos de 2 meses' } } })

  assert.match(html, /Solo hay movimientos de 2 meses/)
  assert.match(html, /no es un crédito negado/)
  assert.doesNotMatch(html, /Cuota máxima, el/)
})

test('antes de autorizar el cliente sabe qué dato va a recibir el almacén', () => {
  const html = mostrar({ almacen: almacen([vista()]), elegida: 's-1' })

  assert.match(html, /hasta <strong>[^<]*80,00/)
  assert.match(html, />Sí, autorizo</)
  assert.match(html, />No autorizo</)
})
