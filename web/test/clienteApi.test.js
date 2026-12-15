import assert from 'node:assert/strict'
import test from 'node:test'
import { ErrorIngreso, ErrorSolicitud, iniciarSesion, registrarSolicitud } from '../src/clienteApi.js'

test('envía las credenciales con el contrato de ingreso y usa el rol de la API', async () => {
  const solicitar = async (url, opciones) => {
    assert.equal(url, '/api/auth/login')
    assert.equal(opciones.method, 'POST')
    assert.deepEqual(JSON.parse(opciones.body), { username: 'asesor.demo', clave: 'clave ficticia' })
    return globalThis.Response.json({ token: 'token-de-prueba', rol: 'asesor', roles: ['asesor'] })
  }

  assert.deepEqual(await iniciarSesion({ usuario: ' asesor.demo ', contrasena: 'clave ficticia' }, { solicitar }), {
    token: 'token-de-prueba', rol: 'asesor',
  })
})

test('distingue credenciales inválidas del bloqueo con fecha de la API', async () => {
  const datos = { usuario: 'demo', contrasena: 'prueba' }
  const bloqueadoHasta = '2026-12-15T00:15:00.000Z'
  const solicitar = async () => globalThis.Response.json({ bloqueadoHasta }, { status: 403 })

  await assert.rejects(iniciarSesion(datos, { solicitar }), (error) => (
    error instanceof ErrorIngreso && error.bloqueadoHasta === Date.parse(bloqueadoHasta)
  ))
  await assert.rejects(iniciarSesion(datos, {
    solicitar: async () => globalThis.Response.json({}, { status: 401 }),
  }), /Usuario o contraseña incorrectos/)
})

const solicitud = {
  cedula: '0000000000', nombres: 'Ana', apellidos: 'Demo', telefono: '0000000000',
  producto: 'Equipo ficticio', precio: '225.25', entrada: '25.25', plazo: '10',
}

test('registra la solicitud con el token y los campos numéricos del contrato', async () => {
  const solicitar = async (url, opciones) => {
    assert.equal(url, '/api/solicitudes')
    assert.equal(opciones.method, 'POST')
    assert.equal(opciones.headers.Authorization, 'Bearer prueba')
    assert.deepEqual(JSON.parse(opciones.body), { ...solicitud, precio: 225.25, entrada: 25.25, plazo: 10 })
    return globalThis.Response.json({ id: 'solicitud-de-prueba', monto: 200, cuotaReferencial: 20 }, { status: 201 })
  }

  const resultado = await registrarSolicitud(solicitud, { token: 'prueba', solicitar })
  assert.equal(resultado.id, 'solicitud-de-prueba')
  assert.equal(resultado.cuotaReferencial, 20)
})

test('distingue la sesión vencida al registrar una solicitud', async () => {
  await assert.rejects(registrarSolicitud(solicitud, {
    token: 'vencido', solicitar: async () => globalThis.Response.json({}, { status: 401 }),
  }), (error) => error instanceof ErrorSolicitud && error.estado === 401)
})
