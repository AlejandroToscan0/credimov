import { leerCentavos, leerPlazo } from './calculoSolicitud.js'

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

export class ErrorSolicitud extends Error {
  constructor(mensaje, estado) {
    super(mensaje)
    this.estado = estado
  }
}

export async function registrarSolicitud(valores, opciones) {
  const correo = valores.correo?.trim()
  const datos = {
    cedula: valores.cedula.trim(),
    nombres: valores.nombres.trim(),
    apellidos: valores.apellidos.trim(),
    telefono: valores.telefono.trim(),
    producto: valores.producto.trim(),
    precio: leerCentavos(valores.precio) / 100,
    entrada: leerCentavos(valores.entrada) / 100,
    plazo: leerPlazo(valores.plazo),
    ...(correo ? { correo } : {}),
  }

  const { respuesta, cuerpo } = await enviarJson('/solicitudes', datos, opciones)
  if (respuesta.status === 401) throw new ErrorSolicitud('Tu sesión venció. Vuelve a ingresar.', 401)
  if (respuesta.status === 403) throw new ErrorSolicitud('Tu rol no permite registrar solicitudes.', 403)
  if (respuesta.status === 400) throw new ErrorSolicitud('Revisa los datos de la solicitud y vuelve a intentar.', 400)
  if (!respuesta.ok || typeof cuerpo?.id !== 'string' || !cuerpo.id) {
    throw new ErrorSolicitud('No se pudo confirmar el registro. Verifica la solicitud antes de volver a enviarla.', respuesta.status)
  }

  return { id: cuerpo.id, producto: cuerpo.producto, monto: cuerpo.monto, cuotaReferencial: cuerpo.cuotaReferencial }
}
