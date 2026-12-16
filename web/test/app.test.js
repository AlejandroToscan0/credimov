import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let vite
let App
let ResumenSolicitud

before(async () => {
  vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })
  App = (await vite.ssrLoadModule('/src/App.jsx')).default
  ResumenSolicitud = (await vite.ssrLoadModule('/src/DetalleSolicitud.jsx')).ResumenSolicitud
})

after(() => vite.close())

const renderizar = (props) => renderToStaticMarkup(createElement(App, props))

test('muestra la página de inicio con el aviso y un enlace al ingreso', () => {
  // Act
  const html = renderizar()

  // Assert
  assert.match(html, /<h1>CrediMov<\/h1>/)
  assert.ok(html.includes('Prototipo académico. Todos los datos son ficticios.'))
  assert.ok(html.includes('href="/ingreso"'))
})

test('el ingreso no pide elegir el rol', () => {
  // Act
  const html = renderizar({ ruta: '/ingreso' })

  // Assert
  assert.ok(html.includes('autoComplete="username"'))
  assert.ok(html.includes('type="password"'))
  assert.ok(!html.includes('<select'))
})

test('cada rol ve solo su menú', () => {
  // Act
  const asesor = renderizar({ ruta: '/solicitudes', sesion: { rol: 'asesor' } })
  const responsable = renderizar({ ruta: '/evaluacion', sesion: { rol: 'responsableCredito' } })

  // Assert
  assert.ok(asesor.includes('href="/solicitudes/nueva"'))
  assert.ok(!asesor.includes('href="/evaluacion"') && !asesor.includes('href="/cuentas"'))
  assert.ok(responsable.includes('href="/evaluacion" aria-current="page"'))
})

test('un rol que escribe la ruta de otro no recibe la pantalla', () => {
  // Act
  const responsable = renderizar({ ruta: '/solicitudes/nueva', sesion: { rol: 'responsableCredito' } })
  const asesor = renderizar({ ruta: '/evaluacion', sesion: { rol: 'asesor' } })

  // Assert
  assert.ok(!responsable.includes('Nueva solicitud de crédito'))
  assert.ok(asesor.includes('Esta página no está en tu menú'))
})

test('sin una sesión con rol conocido se muestra el ingreso', () => {
  // Act
  const html = renderizar({ ruta: '/evaluacion', sesion: { rol: 'desconocido' } })

  // Assert
  assert.ok(html.includes('Ingreso al sistema'))
  assert.ok(!html.includes('<nav'))
})

test('avisa del bloqueo y desactiva el envío', () => {
  // Act
  const html = renderizar({ ruta: '/ingreso', alIngresar() {}, cuentaBloqueada: true })

  // Assert
  assert.match(html, /role="alert">Cuenta bloqueada/)
  assert.match(html, /<button type="submit" disabled="">Ingresar<\/button>/)
})

test('la solicitud tiene los campos obligatorios y el correo opcional', () => {
  // Act
  const html = renderizar({ ruta: '/solicitudes/nueva', sesion: { rol: 'asesor' }, acciones: { registrarSolicitud() {} } })

  // Assert
  for (const campo of ['cedula', 'nombres', 'apellidos', 'celular', 'producto', 'precio', 'entrada', 'plazo']) {
    assert.match(html, new RegExp(`<input(?=[^>]*name="${campo}")(?=[^>]*required="")[^>]*>`))
  }
  assert.match(html, /<input(?=[^>]*name="correo")(?=[^>]*type="email")(?![^>]*required="")[^>]*>/)
  assert.match(html, /<button type="submit">Registrar solicitud<\/button>/)
})

test('el resumen del asesor muestra la compra en dólares', () => {
  // Arrange
  const solicitud = { cliente: 'Ana Demo', producto: 'Cocina', montoFinanciar: 1200, plazo: 12, cuotaPedida: 100 }

  // Act
  const html = renderToStaticMarkup(createElement(ResumenSolicitud, { solicitud }))

  // Assert
  assert.match(html, /1[.\s]?200,00/)
  assert.ok(html.includes('a 12 meses'))
})
