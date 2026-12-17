import { llamar } from '../clienteApi.js'

export const ingresar = (datos) => llamar('/banco/ingreso', { metodo: 'POST', datos })
export const salir = (token) => llamar('/banco/salida', { metodo: 'POST', token })
export const consultarCuenta = (token) => llamar('/banco/cuenta', { token })
export const consultarSolicitudes = (token) => llamar('/banco/solicitudes', { token })
export const autorizar = (token, id, autoriza) =>
  llamar(`/banco/solicitudes/${id}/autorizacion`, { metodo: 'POST', token, datos: { autoriza } })
export const retirar = (token, id) =>
  llamar(`/banco/solicitudes/${id}/revocacion`, { metodo: 'POST', token })
export const decidir = (token, id, acepta) =>
  llamar(`/banco/solicitudes/${id}/decision`, { metodo: 'POST', token, datos: { acepta } })
