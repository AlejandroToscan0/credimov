import './ingreso.css'

export default function Ingreso({ alIngresar, cuentaBloqueada = false }) {
  function enviar(evento) {
    evento.preventDefault()
    if (!alIngresar || cuentaBloqueada) return

    const datos = new FormData(evento.currentTarget)
    alIngresar({ usuario: datos.get('usuario'), contrasena: datos.get('contrasena') })
  }

  return (
    <main className="ingreso">
      <section className="ingreso-panel" aria-labelledby="titulo-ingreso">
        <h1 id="titulo-ingreso">Ingreso al sistema</h1>
        <p>Usa tu usuario del establecimiento.</p>

        <form className="ingreso-formulario" onSubmit={enviar}>
          <label htmlFor="usuario">Usuario</label>
          <input id="usuario" name="usuario" autoComplete="username" autoCapitalize="none" required />

          <label htmlFor="contrasena">Contraseña</label>
          <input id="contrasena" name="contrasena" type="password" autoComplete="current-password" required />

          <button type="submit" disabled={!alIngresar || cuentaBloqueada}>Ingresar</button>
          {cuentaBloqueada && (
            <p className="ingreso-bloqueo" role="alert">Cuenta bloqueada. Vuelve a intentarlo cuando termine el bloqueo.</p>
          )}
          <p>Después de cinco intentos fallidos, la cuenta se bloquea por 15 minutos.</p>
          {!alIngresar && <p>El ingreso estará disponible cuando se conecte la API.</p>}
        </form>

        <a href="/">Volver a CrediMov</a>
      </section>
    </main>
  )
}
