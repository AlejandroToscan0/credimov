import './ingreso.css'

export default function Ingreso({ alIngresar, alCambiarUsuario, cuentaBloqueada = false, mensaje, enviando = false }) {
  function enviar(evento) {
    evento.preventDefault()
    if (!alIngresar || cuentaBloqueada || enviando) return

    const datos = new FormData(evento.currentTarget)
    alIngresar({ usuario: datos.get('usuario'), contrasena: datos.get('contrasena') })
  }

  return (
    <main className="ingreso">
      <section className="ingreso-panel" aria-labelledby="titulo-ingreso">
        <h1 id="titulo-ingreso">Ingreso al sistema</h1>
        <p>Usa tu usuario del establecimiento.</p>

        <form className="ingreso-formulario" onSubmit={enviar} aria-busy={enviando}>
          <label htmlFor="usuario">Usuario</label>
          <input id="usuario" name="usuario" autoComplete="username" autoCapitalize="none" maxLength={30} disabled={enviando} onChange={alCambiarUsuario} required />

          <label htmlFor="contrasena">Contraseña</label>
          <input id="contrasena" name="contrasena" type="password" autoComplete="current-password" disabled={enviando} required />

          <button type="submit" disabled={!alIngresar || cuentaBloqueada || enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
          {cuentaBloqueada && (
            <p className="ingreso-bloqueo" role="alert">Cuenta bloqueada. Vuelve a intentarlo cuando termine el bloqueo.</p>
          )}
          {mensaje && <p className="ingreso-bloqueo" role="alert">{mensaje}</p>}
          <p>Después de cinco intentos fallidos, la cuenta se bloquea por 15 minutos.</p>
          {!alIngresar && <p>El ingreso estará disponible cuando se conecte la API.</p>}
        </form>

        <p><a href="/activar">Activar una cuenta nueva</a></p>
        <p><a href="/">Volver a CrediMov</a></p>
      </section>
    </main>
  )
}
