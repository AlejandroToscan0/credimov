import { useCallback, useEffect, useState } from 'react'
import { nombreEstadoCuenta, nombreRol } from './estados.js'

const campos = [
  { nombre: 'cedula', etiqueta: 'Cédula', inputMode: 'numeric', pattern: '\\d{10}', title: 'Son 10 dígitos', maxLength: 10 },
  { nombre: 'nombres', etiqueta: 'Nombres', maxLength: 80 },
  { nombre: 'apellidos', etiqueta: 'Apellidos', maxLength: 80 },
  { nombre: 'correo', etiqueta: 'Correo', type: 'email', maxLength: 120 },
  { nombre: 'celular', etiqueta: 'Celular (opcional)', type: 'tel', maxLength: 15, required: false },
  { nombre: 'username', etiqueta: 'Usuario', pattern: '[a-zA-Z0-9._\\-]{4,30}', title: 'De 4 a 30 letras, números, punto o guion', maxLength: 30, autoCapitalize: 'none' },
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
    <section className="solicitud" aria-labelledby="titulo-cuentas">
      <h2 id="titulo-cuentas">Cuentas</h2>
      <form onSubmit={crear} aria-busy={ocupado}>
        <fieldset className="solicitud-grupo" disabled={ocupado}>
          <legend>Cuenta nueva</legend>
          {campos.map(({ nombre, etiqueta, ...atributos }) => (
            <div className="solicitud-campo" key={nombre}>
              <label htmlFor={`cuenta-${nombre}`}>{etiqueta}</label>
              <input id={`cuenta-${nombre}`} name={nombre} required autoComplete="off" {...atributos} />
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
      {aviso && <p className="aviso" role="status">{aviso}</p>}
      {error && <p className="solicitud-error" role="alert">{error}</p>}

      {cuentas && (
        <div className="tabla">
          <table>
            <thead>
              <tr><th>Usuario</th><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acción</th></tr>
            </thead>
            <tbody>
              {cuentas.map((cuenta) => (
                <tr key={cuenta.id}>
                  <td>{cuenta.username}</td>
                  <td>{cuenta.nombres} {cuenta.apellidos}</td>
                  <td>{cuenta.correo ?? 'Sin correo'}</td>
                  <td>{nombreRol(cuenta.rol)}</td>
                  <td>{nombreEstadoCuenta(cuenta.estado)}</td>
                  <td>
                    {cuenta.rol !== 'administrador' && (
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
    </section>
  )
}
