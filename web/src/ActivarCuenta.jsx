import { useRef, useState } from 'react'
import MarcoIngreso, { CampoClave } from './MarcoIngreso.jsx'

export default function ActivarCuenta({ alActivar, alReenviar }) {
  const [activada, setActivada] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const correo = useRef(null)

  async function ejecutar(accion) {
    setEnviando(true)
    setError('')
    setAviso('')
    try {
      await accion()
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setEnviando(false)
    }
  }

  function activar(evento) {
    evento.preventDefault()
    const datos = Object.fromEntries(new FormData(evento.currentTarget))
    if (datos.claveNueva !== datos.repetida) {
      setAviso('')
      setError('Las dos claves no son iguales.')
      return
    }
    ejecutar(async () => {
      await alActivar(datos)
      setActivada(true)
    })
  }

  function reenviar() {
    if (!correo.current.reportValidity()) return
    ejecutar(async () => setAviso(`${(await alReenviar(correo.current.value)).mensaje}.`))
  }

  if (activada) {
    return (
      <MarcoIngreso titulo="titulo-activada">
        <h1 id="titulo-activada">Cuenta activa</h1>
        <p role="status">Ya puedes entrar con tu usuario y la clave que acabas de poner.</p>
        <p><a className="boton" href="/ingreso">Ir al ingreso</a></p>
      </MarcoIngreso>
    )
  }

  return (
    <MarcoIngreso titulo="titulo-activar">
      <h1 id="titulo-activar">Activar cuenta</h1>
      <p>Escribe el código de 6 dígitos que llegó a tu correo y pon tu clave.</p>

      <form className="ingreso-formulario" onSubmit={activar} aria-busy={enviando}>
        {aviso && <p className="ingreso-aviso" role="status">{aviso}</p>}
        {error && <p className="ingreso-bloqueo" role="alert">{error}</p>}

        <label htmlFor="correo">Correo</label>
        <input id="correo" name="correo" type="email" autoComplete="email" ref={correo} disabled={enviando} required />

        <label htmlFor="codigo">Código</label>
        <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="Son 6 dígitos" maxLength={6} disabled={enviando} required />

        <label htmlFor="claveNueva">Clave nueva</label>
        <span className="nota" id="nota-clave">Mínimo 10 caracteres</span>
        <CampoClave id="claveNueva" autoComplete="new-password" minLength={10} maxLength={72} disabled={enviando} aria-describedby="nota-clave" required />

        <label htmlFor="repetida">Repite la clave</label>
        <CampoClave id="repetida" autoComplete="new-password" disabled={enviando} required />

        <button type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Activar cuenta'}</button>
        <button type="button" className="boton-secundario" onClick={reenviar} disabled={enviando}>Enviar otro código</button>
      </form>

      <p><a href="/ingreso">Volver al ingreso</a></p>
    </MarcoIngreso>
  )
}
