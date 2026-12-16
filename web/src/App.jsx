import ActivarCuenta from './ActivarCuenta.jsx'
import Cuentas from './Cuentas.jsx'
import DetalleEvaluacion from './DetalleEvaluacion.jsx'
import DetalleSolicitud from './DetalleSolicitud.jsx'
import Evaluaciones from './Evaluaciones.jsx'
import Ingreso from './Ingreso.jsx'
import MenuRol, { inicioDe } from './MenuRol.jsx'
import SolicitudNueva from './SolicitudNueva.jsx'
import Solicitudes from './Solicitudes.jsx'
import './app.css'

const RUTA_DETALLE = /^\/solicitudes\/([0-9a-f-]{36})$/
const RUTA_EVALUACION = /^\/evaluacion\/([0-9a-f-]{36})$/

// Lo que cada rol puede abrir. El permiso real lo revisa la API en cada petición.
function Pantalla({ rol, ruta, acciones, enlaceReciente }) {
  if (rol === 'asesor') {
    if (ruta === '/solicitudes') return <Solicitudes alListar={acciones.listarSolicitudes} />
    if (ruta === '/solicitudes/nueva') return <SolicitudNueva alRegistrar={acciones.registrarSolicitud} />
    const id = RUTA_DETALLE.exec(ruta)?.[1]
    if (id) {
      return (
        <DetalleSolicitud
          key={id}
          id={id}
          enlaceInicial={enlaceReciente?.id === id ? enlaceReciente.enlaceCliente : ''}
          alConsultar={acciones.consultarSolicitud}
          alRenovarEnlace={acciones.renovarEnlace}
          alVender={acciones.registrarVenta}
          alDesistir={acciones.registrarDesistimiento}
        />
      )
    }
  }
  if (rol === 'responsableCredito') {
    if (ruta === '/evaluacion') return <Evaluaciones alListar={acciones.listarEvaluaciones} alVerificar={acciones.verificarQr} />
    const id = RUTA_EVALUACION.exec(ruta)?.[1]
    if (id) {
      return <DetalleEvaluacion key={id} id={id} alConsultar={acciones.consultarEvaluacion} alRegistrar={acciones.registrarPropuesta} />
    }
  }
  if (rol === 'administrador' && ruta === '/cuentas') {
    return <Cuentas alListar={acciones.listarCuentas} alCrear={acciones.crearCuenta} alCambiarEstado={acciones.cambiarEstadoCuenta} />
  }
  return <p>Esta página no está en tu menú. <a href={inicioDe(rol)}>Ir al inicio</a></p>
}

export default function App({
  ruta = '/',
  alIngresar,
  alSalir,
  sesion,
  cuentaBloqueada,
  mensajeIngreso,
  enviandoIngreso,
  alCambiarUsuario,
  acciones = {},
  enlaceReciente,
}) {
  if (ruta === '/activar') {
    return <ActivarCuenta alActivar={acciones.activarCuenta} alReenviar={acciones.reenviarCodigo} />
  }

  if (ruta !== '/') {
    if (!sesion || inicioDe(sesion.rol) === '/ingreso') {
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
        <div className="barra">
          <h1>CrediMov</h1>
          {alSalir && <button type="button" className="boton-secundario" onClick={alSalir}>Cerrar sesión</button>}
        </div>
        <MenuRol rol={sesion.rol} ruta={ruta} />
        <Pantalla rol={sesion.rol} ruta={ruta} acciones={acciones} enlaceReciente={enlaceReciente} />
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
              <p>El cliente decide desde su celular si autoriza revisar sus movimientos.</p>
            </li>
            <li>
              <h3>Propuesta</h3>
              <p>El almacén solo recibe la cuota máxima firmada. Con ella el responsable de crédito registra su propuesta.</p>
            </li>
          </ol>
        </section>
      </div>
    </main>
  )
}
