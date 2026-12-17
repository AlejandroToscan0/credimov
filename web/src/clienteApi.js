import { leerCentavos, leerPlazo } from './calculoSolicitud.js'

const ROLES = ['asesor', 'responsableCredito', 'administrador']

export class ErrorApi extends Error {
  constructor(mensaje, estado) {
    super(mensaje)
    this.estado = estado
  }
}

export class ErrorIngreso extends Error {
  constructor(mensaje, bloqueadoHasta = null) {
    super(mensaje)
    this.bloqueadoHasta = bloqueadoHasta
  }
}

async function pedir(ruta, { metodo = 'GET', datos, token, solicitar = fetch } = {}) {
  const headers = {}
  if (datos) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const respuesta = await solicitar(`/api${ruta}`, {
    method: metodo,
    headers,
    body: datos ? JSON.stringify(datos) : undefined,
  })
  return { respuesta, cuerpo: await respuesta.json().catch(() => null) }
}

// La API manda el motivo en message. Puede ser un texto o una lista de errores.
function explicarError(estado, cuerpo, ruta) {
  // En el banco el 401 también es por una clave mala, por eso vale su mensaje
  if (estado === 401 && !ruta.startsWith('/banco')) return 'Tu sesión terminó. Vuelve a ingresar.'
  if (estado === 403) return 'Tu rol no permite esta acción.'
  const mensaje = [cuerpo?.message].flat()[0]
  if (estado < 500 && typeof mensaje === 'string') return mensaje
  return 'El servicio no está disponible. Vuelve a intentarlo.'
}

export async function llamar(ruta, opciones) {
  let resultado
  try {
    resultado = await pedir(ruta, opciones)
  } catch {
    throw new ErrorApi('No hay conexión con el servicio. Vuelve a intentarlo.', 0)
  }
  const { respuesta, cuerpo } = resultado
  if (!respuesta.ok) throw new ErrorApi(explicarError(respuesta.status, cuerpo, ruta), respuesta.status)
  return cuerpo
}

export async function iniciarSesion({ usuario, contrasena }, opciones) {
  const { respuesta, cuerpo } = await pedir('/auth/login', {
    ...opciones,
    metodo: 'POST',
    datos: { username: usuario.trim(), clave: contrasena },
  })

  if (respuesta.status === 401) throw new ErrorIngreso('Usuario o contraseña incorrectos.')
  if (respuesta.status === 403 && cuerpo?.bloqueadoHasta) {
    const hasta = Date.parse(cuerpo.bloqueadoHasta)
    if (Number.isFinite(hasta)) throw new ErrorIngreso('Cuenta bloqueada.', hasta)
  }
  if (respuesta.status === 429) throw new ErrorIngreso('Demasiados intentos. Espera un minuto.')
  if (!respuesta.ok) throw new ErrorIngreso('No se pudo iniciar sesión. Vuelve a intentarlo.')
  if (typeof cuerpo?.token !== 'string' || !cuerpo.token || !ROLES.includes(cuerpo.rol)) {
    throw new ErrorIngreso('Tu cuenta no tiene un rol de acceso válido.')
  }

  return { token: cuerpo.token, rol: cuerpo.rol }
}

export function registrarSolicitud(valores, opciones) {
  const correo = valores.correo?.trim()
  const datos = {
    cedula: valores.cedula.trim(),
    nombres: valores.nombres.trim(),
    apellidos: valores.apellidos.trim(),
    celular: valores.celular.trim(),
    producto: valores.producto.trim(),
    precio: leerCentavos(valores.precio) / 100,
    entrada: leerCentavos(valores.entrada) / 100,
    plazo: leerPlazo(valores.plazo),
    ...(correo ? { correo } : {}),
  }
  return llamar('/solicitudes', { ...opciones, metodo: 'POST', datos })
}

export const listarSolicitudes = (opciones) => llamar('/solicitudes', opciones)

export const consultarSolicitud = (id, opciones) => llamar(`/solicitudes/${id}`, opciones)

export const renovarEnlace = (id, opciones) =>
  llamar(`/solicitudes/${id}/enlace`, { ...opciones, metodo: 'POST' })

export const registrarVenta = (id, datos, opciones) =>
  llamar(`/solicitudes/${id}/venta`, { ...opciones, metodo: 'POST', datos })

export const registrarDesistimiento = (id, opciones) =>
  llamar(`/solicitudes/${id}/desistimiento`, { ...opciones, metodo: 'POST' })

export const listarEvaluaciones = (opciones) => llamar('/evaluaciones', opciones)

export const consultarEvaluacion = (id, opciones) => llamar(`/evaluaciones/${id}`, opciones)

export const verificarQr = (contenido, opciones) =>
  llamar('/evaluaciones/verificar', { ...opciones, metodo: 'POST', datos: { contenido } })

export function registrarPropuesta(id, { tipo, monto, plazo, motivo }, opciones) {
  const datos = {
    tipo,
    motivo: motivo.trim(),
    ...(tipo === 'parcial' ? { monto: leerCentavos(monto) / 100 } : {}),
    ...(tipo === 'no_recomendado' ? {} : { plazo: leerPlazo(plazo) }),
  }
  return llamar(`/evaluaciones/${id}/propuestas`, { ...opciones, metodo: 'POST', datos })
}

export const listarCuentas = (opciones) => llamar('/cuentas', opciones)

export function crearCuenta(valores, opciones) {
  const celular = valores.celular?.trim()
  const datos = {
    cedula: valores.cedula.trim(),
    nombres: valores.nombres.trim(),
    apellidos: valores.apellidos.trim(),
    correo: valores.correo.trim(),
    username: valores.username.trim(),
    rol: valores.rol,
    ...(celular ? { celular } : {}),
  }
  return llamar('/cuentas', { ...opciones, metodo: 'POST', datos })
}

export const cambiarEstadoCuenta = (id, habilitada, opciones) =>
  llamar(`/cuentas/${id}/estado`, { ...opciones, metodo: 'PATCH', datos: { habilitada } })

export const activarCuenta = ({ correo, codigo, claveNueva }, opciones) =>
  llamar('/cuentas/verificar', {
    ...opciones,
    metodo: 'POST',
    datos: { correo: correo.trim(), codigo: codigo.trim(), claveNueva },
  })

export const reenviarCodigo = (correo, opciones) =>
  llamar('/cuentas/reenviar', { ...opciones, metodo: 'POST', datos: { correo: correo.trim() } })
