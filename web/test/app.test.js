import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let vite
let App
let ResumenSolicitud
let estaEsperando
let FormularioPropuesta
let CierreSolicitud

before(async () => {
  vite = await createServer({
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })
  App = (await vite.ssrLoadModule('/src/App.jsx')).default
  ;({ ResumenSolicitud, estaEsperando } = await vite.ssrLoadModule('/src/DetalleSolicitud.jsx'))
  FormularioPropuesta = (await vite.ssrLoadModule('/src/FormularioPropuesta.jsx')).default
  CierreSolicitud = (await vite.ssrLoadModule('/src/CierreSolicitud.jsx')).default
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

test('el ingreso no pide elegir el rol y lleva a activar la cuenta', () => {
  // Act
  const html = renderizar({ ruta: '/ingreso' })

  // Assert
  assert.ok(html.includes('autoComplete="username"'))
  assert.ok(html.includes('type="password"'))
  assert.ok(!html.includes('<select'))
  assert.ok(html.includes('href="/activar"'))
})

test('cada rol ve solo su menú', () => {
  // Act
  const asesor = renderizar({ ruta: '/solicitudes', sesion: { rol: 'asesor' } })
  const responsable = renderizar({ ruta: '/evaluacion', sesion: { rol: 'responsableCredito' } })
  const administrador = renderizar({ ruta: '/cuentas', sesion: { rol: 'administrador' } })

  // Assert
  assert.ok(asesor.includes('href="/solicitudes/nueva"'))
  assert.ok(!asesor.includes('href="/evaluacion"') && !asesor.includes('href="/cuentas"'))
  assert.ok(responsable.includes('href="/evaluacion" aria-current="page"'))
  assert.ok(administrador.includes('Cuenta nueva'))
  assert.ok(!administrador.includes('href="/solicitudes"'))
})

test('un rol que escribe la ruta de otro no recibe la pantalla', () => {
  // Act
  const responsable = renderizar({ ruta: '/solicitudes/nueva', sesion: { rol: 'responsableCredito' } })
  const asesor = renderizar({ ruta: '/cuentas', sesion: { rol: 'asesor' } })

  // Assert
  assert.ok(!responsable.includes('Nueva solicitud de crédito'))
  assert.ok(!asesor.includes('Cuenta nueva'))
  assert.ok(asesor.includes('Esta página no está en tu menú'))
})

test('la etiqueta del QR de evaluación apunta a un campo con identificador único', () => {
  // Act
  const html = renderizar({ ruta: '/evaluacion', sesion: { rol: 'responsableCredito' } })

  // Assert
  assert.equal((html.match(/ id="contenido"/g) ?? []).length, 1)
  assert.match(html, /<label for="codigo-evaluacion">Código del cliente<\/label>/)
  assert.match(html, /<input[^>]* id="codigo-evaluacion"/)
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

test('activar la cuenta pide correo, código de 6 dígitos y clave de 10 caracteres', () => {
  // Act
  const html = renderizar({ ruta: '/activar' })

  // Assert
  assert.match(html, /<input(?=[^>]*name="codigo")(?=[^>]*maxLength="6")[^>]*>/)
  assert.match(html, /<input(?=[^>]*name="claveNueva")(?=[^>]*minLength="10")[^>]*>/)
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

const evaluacion = {
  solicitud: { montoFinanciar: 1200, plazo: 12, cuotaPedida: 100 },
  acreditacion: { cuotaMaxima: 80 },
  sugerencia: { tipo: 'parcial', monto: 950 },
  propuesta: null,
}

test('la propuesta empieza con lo que sugiere el sistema', () => {
  // Act
  const html = renderToStaticMarkup(createElement(FormularioPropuesta, { evaluacion }))

  // Assert
  assert.match(html, /<input(?=[^>]*value="parcial")(?=[^>]*checked="")[^>]*>/)
  assert.match(html, /<input(?=[^>]*name="monto")(?=[^>]*value="950")[^>]*>/)
  assert.ok(!html.includes('pasa la máxima de'))
})

test('avisa si la cuota propuesta pasa la máxima', () => {
  // Arrange
  const propuesta = { tipo: 'completo', plazo: 12, motivo: 'Tiene otro ingreso comprobado' }

  // Act
  const html = renderToStaticMarkup(createElement(FormularioPropuesta, { evaluacion: { ...evaluacion, propuesta } }))

  // Assert
  assert.ok(html.includes('La cuota pasa la máxima de'))
})

test('la venta es a crédito solo si el cliente aceptó', () => {
  // Act
  const aceptada = renderToStaticMarkup(createElement(CierreSolicitud, { propuesta: { decision: 'aceptada', diferencia: 0 } }))
  const rechazada = renderToStaticMarkup(createElement(CierreSolicitud, { propuesta: { decision: 'rechazada', diferencia: 250 } }))

  // Assert
  assert.ok(aceptada.includes('Registrar venta a crédito') && !aceptada.includes('Forma de pago'))
  assert.ok(rechazada.includes('Registrar venta con pago habitual') && rechazada.includes('Transferencia'))
})

test('deja de preguntar cuando ya no falta la respuesta de nadie', () => {
  // Arrange
  const conPropuesta = (propuesta) => ({ estado: 'con_propuesta', propuesta })

  // Act y Assert
  assert.ok(estaEsperando({ estado: 'autorizada' }))
  assert.ok(estaEsperando(conPropuesta({ tipo: 'parcial', decision: null })))
  assert.ok(!estaEsperando(conPropuesta({ tipo: 'parcial', decision: 'aceptada' })))
  assert.ok(!estaEsperando(conPropuesta({ tipo: 'no_recomendado', decision: null })))
  assert.ok(!estaEsperando({ estado: 'en_revision' }))
})
