import ActivarCuenta from './ActivarCuenta.jsx'
import Cuentas from './Cuentas.jsx'
import DetalleEvaluacion from './DetalleEvaluacion.jsx'
import DetalleSolicitud from './DetalleSolicitud.jsx'
import { nombreRol } from './estados.js'
import Evaluaciones from './Evaluaciones.jsx'
import Ingreso from './Ingreso.jsx'
import MenuRol, { inicioDe } from './MenuRol.jsx'
import { PASOS } from './recorrido.js'
import SolicitudNueva from './SolicitudNueva.jsx'
import Solicitudes from './Solicitudes.jsx'
import './app.css'

// Qué pasa en cada paso y quién lo hace
const EXPLICACION = [
  ['Asesor, en la web', 'Registra la compra y la cuota que pide el cliente.'],
  ['Cliente, desde su banco', 'Lee para qué se usan sus datos y decide si autoriza.'],
  ['Cliente, desde su banco', 'Recibe un QR que solo lleva su cuota máxima.'],
  ['Responsable de crédito, en la web', 'Lee el QR y propone crédito completo, parcial o ninguno.'],
  ['Cliente y asesor', 'El cliente acepta o no, y el asesor registra la venta.'],
]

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
  return (
    <div className="vacio">
      <h1>Página no disponible</h1>
      <p>Esta página no está en tu menú.</p>
      <a className="boton" href={inicioDe(rol)}>Ir al inicio</a>
    </div>
  )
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
  porVencer = false,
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
      <>
        <a className="saltar" href="#contenido">Saltar al contenido</a>
        <header className="cabecera-app">
          <div className="contenedor">
            <span className="marca">CrediMov</span>
            <MenuRol rol={sesion.rol} ruta={ruta} />
            <div className="sesion">
              <p>{sesion.usuario && <strong>{sesion.usuario}</strong>}{nombreRol(sesion.rol)}</p>
              {alSalir && <button type="button" className="boton-claro" onClick={alSalir}>Cerrar sesión</button>}
            </div>
          </div>
        </header>
        <main id="contenido" tabIndex={-1} className="contenedor contenido">
          <Pantalla rol={sesion.rol} ruta={ruta} acciones={acciones} enlaceReciente={enlaceReciente} />
        </main>
        {porVencer && (
          <p className="aviso aviso-alerta aviso-sesion" role="alert">
            Tu sesión se cierra en un minuto. Mueve el mouse o presiona una tecla para seguir.
          </p>
        )}
      </>
    )
  }

  return (
    <>
      <header className="portada">
        <div className="contenedor">
          <h1>CrediMov</h1>
          <p>Crédito completo o parcial en la misma visita, con los movimientos que el cliente autoriza.</p>
          <div className="portada-acciones">
            <a className="boton" href="/ingreso">Ingresar al sistema</a>
            <a className="boton-claro" href="/banco">Soy cliente, ir a mi banco</a>
          </div>
        </div>
      </header>

      <main className="contenedor contenido">
        <h2>Cómo funciona</h2>
        <ol className="pasos">
          {PASOS.map((nombre, indice) => (
            <li key={nombre}>
              <h3>{nombre}</h3>
              <p className="quien">{EXPLICACION[indice][0]}</p>
              <p>{EXPLICACION[indice][1]}</p>
            </li>
          ))}
        </ol>
        <p className="aviso">Prototipo académico. Todos los datos son ficticios.</p>
      </main>
    </>
  )
}
