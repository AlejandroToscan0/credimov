import { useCallback, useEffect, useState } from 'react'
import { nombreEstadoCuenta, nombreRol, tonoEstado } from './estados.js'
import EtiquetaEstado from './EtiquetaEstado.jsx'
import './solicitud.css'

const campos = [
  { nombre: 'cedula', etiqueta: 'Cédula', inputMode: 'numeric', pattern: '\\d{10}', title: 'Son 10 dígitos', maxLength: 10, ayuda: '10 dígitos, sin guion' },
  { nombre: 'nombres', etiqueta: 'Nombres', maxLength: 80 },
  { nombre: 'apellidos', etiqueta: 'Apellidos', maxLength: 80 },
  { nombre: 'correo', etiqueta: 'Correo', type: 'email', maxLength: 120, ayuda: 'Ahí llega el código para activar' },
  { nombre: 'celular', etiqueta: 'Celular (opcional)', type: 'tel', maxLength: 15, required: false },
  { nombre: 'username', etiqueta: 'Usuario', pattern: '[a-zA-Z0-9._\\-]{4,30}', title: 'De 4 a 30 letras, números, punto o guion', maxLength: 30, autoCapitalize: 'none', ayuda: 'De 4 a 30, sin espacios' },
]

export default function Cuentas({ alListar, alCrear, alCambiarEstado }) {
  const [cuentas, setCuentas] = useState(null)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const cargar = useCallback(async () => {
    try {
      setCuentas(await alListar())
    } catch (fallo) {
      setError(fallo.message)
    }
  }, [alListar])

  useEffect(() => { cargar() }, [cargar])

  async function ejecutar(accion) {
    setOcupado(true)
    setError('')
    setAviso('')
    try {
      setAviso(await accion())
      await cargar()
      return true
    } catch (fallo) {
      setError(fallo.message)
      return false
    } finally {
      setOcupado(false)
    }
  }

  async function crear(evento) {
    evento.preventDefault()
    const formulario = evento.currentTarget
    const valores = Object.fromEntries(new FormData(formulario))
    const creada = await ejecutar(async () => {
      const cuenta = await alCrear(valores)
      return cuenta.correoEnviado
        ? `Cuenta ${cuenta.username} creada. El código de activación llegó a ${valores.correo}.`
        : `Cuenta ${cuenta.username} creada, pero el correo no salió. La persona puede pedir otro código en "Activar cuenta".`
    })
    if (creada) formulario.reset()
  }

  function cambiarEstado(cuenta) {
    const habilitada = cuenta.estado === 'deshabilitada'
    return ejecutar(async () => {
      await alCambiarEstado(cuenta.id, habilitada)
      return `Cuenta ${cuenta.username} ${habilitada ? 'habilitada' : 'deshabilitada'}.`
    })
  }

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Cuentas</h1>
          <p>Crea las cuentas del personal. Cada persona pone su propia clave al activar la suya.</p>
        </div>
      </div>
      {aviso && <p className="aviso aviso-bien" role="status">{aviso}</p>}
      {error && <p className="aviso-error" role="alert">{error}</p>}

      <form onSubmit={crear} aria-busy={ocupado}>
        <fieldset className="solicitud-grupo" disabled={ocupado}>
          <legend>Cuenta nueva</legend>
          {campos.map(({ nombre, etiqueta, ayuda, ...atributos }) => (
            <div className="solicitud-campo" key={nombre}>
              <label htmlFor={`cuenta-${nombre}`}>{etiqueta}</label>
              <input id={`cuenta-${nombre}`} name={nombre} required autoComplete="off" aria-describedby={ayuda && `ayuda-${nombre}`} {...atributos} />
              {ayuda && <span className="ayuda" id={`ayuda-${nombre}`}>{ayuda}</span>}
            </div>
          ))}
          <div className="solicitud-campo">
            <label htmlFor="cuenta-rol">Rol</label>
            <select id="cuenta-rol" name="rol" required defaultValue="">
              <option value="" disabled>Elige un rol</option>
              <option value="asesor">{nombreRol('asesor')}</option>
              <option value="responsableCredito">{nombreRol('responsableCredito')}</option>
            </select>
          </div>
        </fieldset>
        <div className="solicitud-acciones">
          <button type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Crear cuenta'}</button>
        </div>
      </form>

      <h2 className="subtitulo">Personal registrado</h2>
      {!cuentas && !error && <p role="status">Cargando cuentas…</p>}
      {cuentas && (
        <div className="tabla">
          <table>
            <thead>
              <tr><th scope="col">Usuario</th><th scope="col">Nombre</th><th scope="col">Rol</th><th scope="col">Estado</th><th scope="col">Acción</th></tr>
            </thead>
            <tbody>
              {cuentas.map((cuenta) => (
                <tr key={cuenta.id}>
                  <td data-titulo="Usuario">{cuenta.username}</td>
                  <td data-titulo="Nombre"><span>{cuenta.nombres} {cuenta.apellidos}<small>{cuenta.correo ?? 'Sin correo'}</small></span></td>
                  <td data-titulo="Rol">{nombreRol(cuenta.rol)}</td>
                  <td data-titulo="Estado"><EtiquetaEstado tono={tonoEstado(cuenta.estado)}>{nombreEstadoCuenta(cuenta.estado)}</EtiquetaEstado></td>
                  <td data-titulo="Acción">
                    {cuenta.rol === 'administrador' ? 'Ninguna' : (
                      <button type="button" className="boton-secundario" disabled={ocupado} onClick={() => cambiarEstado(cuenta)}>
                        {cuenta.estado === 'deshabilitada' ? 'Habilitar' : 'Deshabilitar'}
                        <span className="solo-lector"> la cuenta {cuenta.username}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
