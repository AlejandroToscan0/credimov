import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('muestra la página de inicio y el aviso de datos ficticios', async () => {
  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
  })

  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
    const html = renderToStaticMarkup(createElement(App))

    assert.match(html, /<h1>CrediMov<\/h1>/)
    assert.ok(html.includes('Prototipo académico. Todos los datos son ficticios.'))
    assert.match(html, /<h2 id="como-funciona">Cómo funciona<\/h2>/)
  } finally {
    await vite.close()
  }
})
