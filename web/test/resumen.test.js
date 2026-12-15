import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const resumen = { promedioIngresos: 620, promedioGastosFijos: 410, disponibleMensual: 210, cuotaMaxima: 84 }

async function renderizarResumen(rol, datos) {
  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })

  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
    return renderToStaticMarkup(createElement(App, {
      ruta: '/evaluacion',
      sesion: rol && { rol },
      resumenFinanciero: datos,
    }))
  } finally {
    await vite.close()
  }
}

test('muestra los indicadores suministrados al responsable de crédito', async () => {
  const html = await renderizarResumen('responsableCredito', resumen)
  assert.ok(html.includes('Resumen financiero'))
  assert.ok(html.includes('Ingresos recurrentes'))
  assert.ok(html.includes('Gastos fijos'))
  assert.ok(html.includes('Disponible mensual'))
  assert.ok(html.includes('Cuota máxima sugerida'))
  assert.ok(html.includes('84,00'))
})

test('oculta los datos del resumen a quien no es responsable, aun por URL directa', async () => {
  for (const rol of ['asesor', null]) {
    const html = await renderizarResumen(rol, resumen)
    assert.ok(!html.includes('Resumen financiero'))
    assert.ok(!html.includes('84,00'))
  }
})

test('distingue un resumen sin datos de un monto de cero', async () => {
  const htmlSinDatos = await renderizarResumen('responsableCredito', null)
  assert.ok(htmlSinDatos.includes('Aún no hay un resumen autorizado disponible.'))
  assert.match(htmlSinDatos, /aria-label="Sin datos">—/)

  const htmlConCero = await renderizarResumen('responsableCredito', { ...resumen, cuotaMaxima: 0 })
  assert.ok(htmlConCero.includes('0,00'))
  assert.ok(!htmlConCero.includes('aria-label="Sin datos"'))
})
