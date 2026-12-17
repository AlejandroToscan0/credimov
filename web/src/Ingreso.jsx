import MarcoIngreso, { CampoClave } from './MarcoIngreso.jsx'

export default function Ingreso({ alIngresar, alCambiarUsuario, cuentaBloqueada = false, mensaje, enviando = false }) {
  function enviar(evento) {
    evento.preventDefault()
    if (!alIngresar || cuentaBloqueada || enviando) return

    const datos = new FormData(evento.currentTarget)
    alIngresar({ usuario: datos.get('usuario'), contrasena: datos.get('contrasena') })
  }

  return (
    <MarcoIngreso titulo="titulo-ingreso">
      <h1 id="titulo-ingreso">Ingreso al sistema</h1>
      <p>Para el personal del almacén. El cliente usa la app de su celular.</p>

      <form className="ingreso-formulario" onSubmit={enviar} aria-busy={enviando}>
        {cuentaBloqueada && (
          <p className="ingreso-bloqueo" role="alert">Cuenta bloqueada. Vuelve a intentarlo cuando termine el bloqueo.</p>
        )}
        {mensaje && <p className="ingreso-bloqueo" role="alert">{mensaje}</p>}

        <label htmlFor="usuario">Usuario</label>
        <input id="usuario" name="usuario" autoComplete="username" autoCapitalize="none" spellCheck="false" maxLength={30} disabled={enviando} onChange={alCambiarUsuario} required />

        <label htmlFor="contrasena">Contraseña</label>
        <CampoClave id="contrasena" autoComplete="current-password" disabled={enviando} aria-describedby="nota-intentos" required />

        <button type="submit" disabled={!alIngresar || cuentaBloqueada || enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
        <p className="nota" id="nota-intentos">Después de cinco intentos fallidos, la cuenta se bloquea por 15 minutos.</p>
        {!alIngresar && <p>El ingreso estará disponible cuando se conecte la API.</p>}
      </form>

      <p>¿Te crearon una cuenta? <a href="/activar">Actívala con el código del correo</a></p>
    </MarcoIngreso>
  )
}
