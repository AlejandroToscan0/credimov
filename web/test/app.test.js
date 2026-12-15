import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

async function renderizar(props) {
  const vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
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

test('muestra Evaluación solo en el menú del responsable de crédito', async () => {
  const htmlAsesor = await renderizar({ ruta: '/solicitudes', sesion: { rol: 'asesor' } })
  const htmlResponsable = await renderizar({ ruta: '/evaluacion', sesion: { rol: 'responsableCredito' } })

  assert.ok(htmlAsesor.includes('Nueva solicitud'))
  assert.ok(!htmlAsesor.includes('href="/evaluacion"'))
  assert.ok(htmlResponsable.includes('href="/evaluacion" aria-current="page"'))
})

test('oculta el menú cuando falta una sesión con un rol conocido', async () => {
  const html = await renderizar({ ruta: '/evaluacion', sesion: { rol: 'desconocido' } })

  assert.ok(html.includes('Ingreso al sistema'))
  assert.ok(!html.includes('<nav'))
})

test('avisa del bloqueo y desactiva el envío cuando la cuenta está bloqueada', async () => {
  const html = await renderizar({ ruta: '/ingreso', alIngresar() {}, cuentaBloqueada: true })

  assert.match(html, /role="alert">Cuenta bloqueada/)
  assert.match(html, /<button type="submit" disabled="">Ingresar<\/button>/)
  assert.ok(html.includes('cinco intentos fallidos'))
  assert.ok(html.includes('15 minutos'))
})

test('el asesor puede ver los campos del cliente, producto y monto de la solicitud', async () => {
  const html = await renderizar({ ruta: '/solicitudes/nueva', sesion: { rol: 'asesor' } })

  assert.ok(html.includes('Nueva solicitud de crédito'))
  for (const campo of ['cedula', 'nombres', 'apellidos', 'telefono', 'producto', 'precio', 'entrada', 'plazo']) {
    assert.match(html, new RegExp(`<input(?=[^>]*name="${campo}")(?=[^>]*required="")[^>]*>`))
  }
  assert.match(html, /<input(?=[^>]*name="correo")(?=[^>]*type="email")(?![^>]*required="")[^>]*>/)
  assert.ok(html.includes('Cuota referencial sin intereses'))
  assert.match(html, /<button type="submit" disabled="">Registrar solicitud<\/button>/)
})

test('el responsable que abre la ruta de nueva solicitud no recibe el formulario', async () => {
  const html = await renderizar({ ruta: '/solicitudes/nueva', sesion: { rol: 'responsableCredito' } })
  assert.ok(!html.includes('Nueva solicitud de crédito'))
})
