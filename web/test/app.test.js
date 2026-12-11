import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

async function renderizar(props) {
  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  })

  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
    return renderToStaticMarkup(createElement(App, props))
  } finally {
    await vite.close()
  }
}

test('muestra la página de inicio con el aviso y un enlace al ingreso', async () => {
  const html = await renderizar()
  assert.match(html, /<h1>CrediMov<\/h1>/)
  assert.ok(html.includes('Prototipo académico. Todos los datos son ficticios.'))
  assert.match(html, /<h2 id="como-funciona">Cómo funciona<\/h2>/)
  assert.ok(html.includes('href="/ingreso"'))
})

test('el ingreso pide usuario y contraseña sin enviar datos hasta que se conecte la API', async () => {
  const html = await renderizar({ ruta: '/ingreso' })
  assert.ok(html.includes('autoComplete="username"'))
  assert.ok(html.includes('type="password"'))
  assert.match(html, /<button type="submit" disabled="">Ingresar<\/button>/)
})
