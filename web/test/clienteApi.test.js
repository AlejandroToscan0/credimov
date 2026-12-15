import assert from 'node:assert/strict'
import test from 'node:test'
import { ErrorIngreso, iniciarSesion } from '../src/clienteApi.js'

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
