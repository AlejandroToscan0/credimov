import AutorizacionCliente from './AutorizacionCliente.jsx'
import Ingreso from './Ingreso.jsx'
import MenuRol from './MenuRol.jsx'
import ResumenFinanciero from './ResumenFinanciero.jsx'
import SolicitudNueva from './SolicitudNueva.jsx'
import './app.css'

export default function App({
  ruta = '/',
  alIngresar,
  alSalir,
  sesion,
  cuentaBloqueada,
  mensajeIngreso,
  enviandoIngreso,
  alCambiarUsuario,
  alRegistrarSolicitud,
  solicitudParaAutorizar,
  alAutorizarMovimientos,
  resumenFinanciero,
}) {
  if (ruta !== '/') {
    const rol = sesion?.rol
    if (rol !== 'asesor' && rol !== 'responsableCredito') {
      return (
        <Ingreso
          alIngresar={alIngresar}
          cuentaBloqueada={cuentaBloqueada}
          mensaje={mensajeIngreso}
          enviando={enviandoIngreso}
          alCambiarUsuario={alCambiarUsuario}
        />
      )
    }

    return (
      <main className="contenedor contenido">
        <h1>CrediMov</h1>
        <MenuRol rol={rol} ruta={ruta} />
        {alSalir && <button type="button" onClick={alSalir}>Cerrar sesión</button>}
        {rol === 'responsableCredito' && ruta === '/evaluacion' && <ResumenFinanciero resumen={resumenFinanciero} />}
        {rol === 'asesor' && ruta === '/solicitudes/nueva' && <SolicitudNueva alRegistrar={alRegistrarSolicitud} />}
        {rol === 'asesor' && ruta === '/solicitudes/autorizacion' && (
          <AutorizacionCliente
            solicitud={solicitudParaAutorizar}
            alAutorizar={alAutorizarMovimientos}
          />
        )}
      </main>
    )
  }

  return (
    <main>
      <header className="cabecera">
        <div className="contenedor">
          <h1>CrediMov</h1>
          <p>Evaluación de crédito comercial en el almacén</p>
          <a className="enlace-ingreso" href="/ingreso">Ingresar al sistema</a>
        </div>
      </header>

      <div className="contenedor contenido">
        <p className="aviso">Prototipo académico. Todos los datos son ficticios.</p>

        <section aria-labelledby="como-funciona">
          <h2 id="como-funciona">Cómo funciona</h2>
          <ol className="pasos">
            <li>
              <h3>Solicitud</h3>
              <p>El asesor registra la compra a crédito que solicita el cliente.</p>
            </li>
            <li>
              <h3>Autorización</h3>
              <p>El cliente decide si autoriza revisar un resumen de sus movimientos.</p>
            </li>
            <li>
              <h3>Propuesta</h3>
              <p>El responsable de crédito revisa el resumen autorizado y registra su propuesta.</p>
            </li>
          </ol>
        </section>
      </div>
    </main>
  )
}
