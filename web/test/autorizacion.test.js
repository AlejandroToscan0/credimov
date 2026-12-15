import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

async function cargarModulo(ruta) {
  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })

  try {
    return await vite.ssrLoadModule(ruta)
  } finally {
    await vite.close()
  }
}

test('explica el consentimiento y el periodo antes de autorizar', async () => {
  const { default: App } = await cargarModulo('/src/App.jsx')
  const html = renderToStaticMarkup(createElement(App, {
    ruta: '/solicitudes/autorizacion',
    sesion: { rol: 'asesor' },
    solicitudParaAutorizar: { id: 'solicitud-1' },
    alAutorizarMovimientos() {},
  }))

  assert.ok(html.includes('Consentimiento informado'))
  assert.ok(html.includes('evaluar únicamente esta solicitud de crédito comercial'))
  assert.ok(html.includes('últimos tres meses'))
  assert.match(html, /<input[^>]*name="decisionAutorizacion"[^>]*value="autoriza"/)
  assert.match(html, /<input[^>]*name="decisionAutorizacion"[^>]*value="noAutoriza"/)
  assert.ok(html.includes('Continúa con el pago habitual sin evaluar movimientos en CrediMov.'))
  assert.match(html, /<button type="submit" disabled="">Autorizar y continuar<\/button>/)
  assert.ok(!html.includes('Registre primero la solicitud'))
})

test('explica la negativa y el paso a pago habitual sin fingir que se guardó', async () => {
  const { EstadoSinAutorizacion } = await cargarModulo('/src/AutorizacionCliente.jsx')
  const html = renderToStaticMarkup(createElement(EstadoSinAutorizacion))

  assert.ok(html.includes('Sin autorización de movimientos'))
  assert.ok(html.includes('La evaluación de crédito no continuará'))
  assert.ok(html.includes('no se consultarán movimientos'))
  assert.ok(html.includes('pago habitual del almacén'))
  assert.ok(html.includes('todavía no se guarda'))
  assert.ok(html.includes('href="/solicitudes"'))
})

test('explica que la API de autorización sigue pendiente cuando ya existe la solicitud', async () => {
  const { default: App } = await cargarModulo('/src/App.jsx')
  const html = renderToStaticMarkup(createElement(App, {
    ruta: '/solicitudes/autorizacion',
    sesion: { rol: 'asesor' },
    solicitudParaAutorizar: { id: 'solicitud-1', producto: 'Refrigeradora' },
  }))

  assert.ok(html.includes('Refrigeradora'))
  assert.ok(html.includes('el endpoint de autorización todavía no está disponible'))
  assert.ok(html.includes('Ninguna decisión se enviará desde esta pantalla.'))
  assert.match(html, /<button type="submit" disabled="">Autorizar y continuar<\/button>/)
})

test('pide registrar primero la solicitud cuando no está disponible en la sesión', async () => {
  const { default: App } = await cargarModulo('/src/App.jsx')
  const html = renderToStaticMarkup(createElement(App, {
    ruta: '/solicitudes/autorizacion',
    sesion: { rol: 'asesor' },
  }))

  assert.ok(html.includes('Registre primero la solicitud para habilitar esta decisión.'))
  assert.match(html, /<button type="submit" disabled="">Autorizar y continuar<\/button>/)
})
