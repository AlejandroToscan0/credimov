import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activarCuenta, cambiarEstadoCuenta, crearCuenta, ErrorApi, ErrorIngreso, iniciarSesion, listarCuentas, registrarPropuesta, registrarSolicitud,
  registrarVenta, renovarEnlace, verificarQr,
} from '../src/clienteApi.js'

// Reemplaza a fetch: guarda lo que se envió y contesta lo que se le diga
function simularApi(cuerpo, estado = 200) {
  const llamadas = []
  const solicitar = async (url, { method, headers, body }) => {
    llamadas.push({ url, method, headers, datos: body && JSON.parse(body) })
    return globalThis.Response.json(cuerpo, { status: estado })
  }
  return { llamadas, solicitar }
}

const credenciales = { usuario: ' asesor.demo ', contrasena: 'clave ficticia' }
const solicitud = {
  cedula: '0000000001', nombres: 'Ana', apellidos: 'Demo', celular: '0990000000',
  producto: 'Equipo ficticio', precio: '225.25', entrada: '25.25', plazo: '10',
}

test('envía las credenciales y toma el rol que devuelve la API', async () => {
  // Arrange
  const { llamadas, solicitar } = simularApi({ token: 'token-de-prueba', rol: 'administrador', roles: ['administrador'] })

  // Act
  const sesion = await iniciarSesion(credenciales, { solicitar })

  // Assert
  assert.deepEqual(sesion, { token: 'token-de-prueba', rol: 'administrador' })
  assert.equal(llamadas[0].url, '/api/auth/login')
  assert.deepEqual(llamadas[0].datos, { username: 'asesor.demo', clave: 'clave ficticia' })
})

test('distingue credenciales incorrectas, bloqueo con fecha y demasiados intentos', async () => {
  // Arrange
  const bloqueadoHasta = '2026-12-16T00:15:00.000Z'
  const incorrectas = simularApi({}, 401)
  const bloqueada = simularApi({ bloqueadoHasta }, 403)
  const limite = simularApi({}, 429)

  // Act
  const intentos = [incorrectas, bloqueada, limite].map(({ solicitar }) => iniciarSesion(credenciales, { solicitar }))

  // Assert
  await assert.rejects(intentos[0], /Usuario o contraseña incorrectos/)
  await assert.rejects(intentos[1], (error) => (
    error instanceof ErrorIngreso && error.bloqueadoHasta === Date.parse(bloqueadoHasta)
  ))
  await assert.rejects(intentos[2], /Espera un minuto/)
})

test('no acepta un rol que la web no conoce', async () => {
  // Arrange
  const { solicitar } = simularApi({ token: 'token', rol: null })

  // Act
  const intento = iniciarSesion(credenciales, { solicitar })

  // Assert
  await assert.rejects(intento, /rol de acceso válido/)
})

test('registra la solicitud con los nombres que pide la API', async () => {
  // Arrange
  const { llamadas, solicitar } = simularApi({ id: 's-1', numero: 'SOL-000001', enlaceCliente: 'CREDIMOV|ENLACE|abc' }, 201)

  // Act
  const registrada = await registrarSolicitud(solicitud, { token: 'prueba', solicitar })

  // Assert
  assert.equal(registrada.enlaceCliente, 'CREDIMOV|ENLACE|abc')
  assert.equal(llamadas[0].url, '/api/solicitudes')
  assert.equal(llamadas[0].headers.Authorization, 'Bearer prueba')
  assert.deepEqual(llamadas[0].datos, { ...solicitud, precio: 225.25, entrada: 25.25, plazo: 10 })
})

test('usa la ruta y el método de cada acción', async () => {
  // Arrange
  const { llamadas, solicitar } = simularApi({})
  const opciones = { token: 'prueba', solicitar }

  // Act
  await renovarEnlace('s-1', opciones)
  await listarCuentas(opciones)
  await crearCuenta({ cedula: '0000000010', nombres: 'Ana', apellidos: 'Demo', correo: ' ana@prueba.ec ', username: 'ana.demo', rol: 'asesor', celular: '' }, opciones)
  await cambiarEstadoCuenta('u-1', false, opciones)
  await activarCuenta({ correo: 'ana@prueba.ec', codigo: '123456', claveNueva: 'ClaveNueva2026', repetida: 'ClaveNueva2026' }, { solicitar })

  // Assert
  assert.deepEqual(llamadas.map(({ method, url }) => `${method} ${url}`), [
    'POST /api/solicitudes/s-1/enlace',
    'GET /api/cuentas',
    'POST /api/cuentas',
    'PATCH /api/cuentas/u-1/estado',
    'POST /api/cuentas/verificar',
  ])
  assert.deepEqual(llamadas[2].datos, {
    cedula: '0000000010', nombres: 'Ana', apellidos: 'Demo', correo: 'ana@prueba.ec', username: 'ana.demo', rol: 'asesor',
  })
  assert.deepEqual(llamadas[3].datos, { habilitada: false })
  assert.deepEqual(Object.keys(llamadas[4].datos), ['correo', 'codigo', 'claveNueva'])
})

test('muestra el motivo de la API y no los errores internos', async () => {
  // Arrange
  const casos = [
    [simularApi({ message: ['La cédula debe tener 10 dígitos', 'otro'] }, 400), /La cédula debe tener 10 dígitos/],
    [simularApi({ message: 'Ese correo ya está registrado' }, 409), /Ese correo ya está registrado/],
    [simularApi({ message: 'La cuenta ya no está activa' }, 401), /Tu sesión terminó/],
    [simularApi({ message: 'Internal server error' }, 500), /El servicio no está disponible/],
    [{ solicitar: async () => { throw new TypeError('fetch failed') } }, /No hay conexión/],
  ]

  for (const [{ solicitar }, esperado] of casos) {
    // Act
    const intento = listarCuentas({ token: 'prueba', solicitar })

    // Assert
    await assert.rejects(intento, (error) => error instanceof ErrorApi && esperado.test(error.message))
  }
})

test('envía el QR, la propuesta y la venta con los datos que pide la API', async () => {
  // Arrange
  const { llamadas, solicitar } = simularApi({})
  const opciones = { token: 'prueba', solicitar }

  // Act
  await verificarQr('CREDIMOV|ACRED|x.y', opciones)
  await registrarPropuesta('s-1', { tipo: 'parcial', monto: '950.50', plazo: '12', motivo: ' Alcanza la cuota ' }, opciones)
  await registrarPropuesta('s-1', { tipo: 'no_recomendado', monto: '950', plazo: '12', motivo: 'No alcanza' }, opciones)
  await registrarVenta('s-1', { tipo: 'credito', formaPago: 'efectivo' }, opciones)

  // Assert
  assert.deepEqual(llamadas.map(({ url, datos }) => [url, datos]), [
    ['/api/evaluaciones/verificar', { contenido: 'CREDIMOV|ACRED|x.y' }],
    ['/api/evaluaciones/s-1/propuestas', { tipo: 'parcial', motivo: 'Alcanza la cuota', monto: 950.5, plazo: 12 }],
    ['/api/evaluaciones/s-1/propuestas', { tipo: 'no_recomendado', motivo: 'No alcanza' }],
    ['/api/solicitudes/s-1/venta', { tipo: 'credito', formaPago: 'efectivo' }],
  ])
})
