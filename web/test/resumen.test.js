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

test('muestra los tres meses en orden con una escala común y valores accesibles', async () => {
  const html = await renderizarResumen('responsableCredito', { ...resumen, meses: [
    { mes: '2026-12', ingresosRecurrentes: 200, gastosFijos: 100 },
    { mes: '2026-10', ingresosRecurrentes: 400, gastosFijos: 150 },
    { mes: '2026-11', ingresosRecurrentes: 300, gastosFijos: null },
  ] })

  assert.match(html, /height:100%/)
  assert.match(html, /height:50%/)
  assert.match(html, /octubre de 2026[\s\S]*noviembre de 2026[\s\S]*diciembre de 2026/)
  assert.ok(html.includes('Valores mensuales del gráfico'))
  assert.match(html, /<td>Sin datos<\/td>/)
})

test('informa que falta cobertura cuando llegan menos de tres meses', async () => {
  const html = await renderizarResumen('responsableCredito', { ...resumen, meses: [
    { mes: '2026-11', ingresosRecurrentes: 80, gastosFijos: 0 },
    { mes: '2026-12', ingresosRecurrentes: null, gastosFijos: 10 },
  ] })

  assert.ok(html.includes('Hay datos para 2 de los 3 meses.'))
  assert.match(html, /height:0%/)
})
