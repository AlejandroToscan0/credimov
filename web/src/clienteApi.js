export async function enviarJson(ruta, datos, { token, solicitar = fetch } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`

  const respuesta = await solicitar(`/api${ruta}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(datos),
  })

  return { respuesta, cuerpo: await respuesta.json().catch(() => null) }
}

export class ErrorIngreso extends Error {
  constructor(mensaje, bloqueadoHasta = null) {
    super(mensaje)
    this.bloqueadoHasta = bloqueadoHasta
  }
}

export async function iniciarSesion({ usuario, contrasena }, opciones) {
  const { respuesta, cuerpo } = await enviarJson('/auth/login', {
    username: usuario.trim(),
    clave: contrasena,
  }, opciones)

  if (respuesta.status === 401) throw new ErrorIngreso('Usuario o contraseña incorrectos.')
  if (respuesta.status === 403 && cuerpo?.bloqueadoHasta) {
    const hasta = Date.parse(cuerpo.bloqueadoHasta)
    if (Number.isFinite(hasta)) throw new ErrorIngreso('Cuenta bloqueada.', hasta)
  }
  if (!respuesta.ok) throw new ErrorIngreso('No se pudo iniciar sesión. Vuelve a intentarlo.')
  if (typeof cuerpo?.token !== 'string' || !cuerpo.token || !['asesor', 'responsableCredito'].includes(cuerpo.rol)) {
    throw new ErrorIngreso('Tu cuenta no tiene un rol de acceso válido.')
  }

  return { token: cuerpo.token, rol: cuerpo.rol }
}
