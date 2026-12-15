import { useEffect, useRef, useState } from 'react'
import App from './App.jsx'
import { ErrorIngreso, ErrorSolicitud, iniciarSesion, registrarSolicitud } from './clienteApi.js'

export default function Principal() {
  const [ruta, setRuta] = useState(window.location.pathname)
  const [sesion, setSesion] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [solicitudParaAutorizar, setSolicitudParaAutorizar] = useState(null)
  const [bloqueadoHasta, setBloqueadoHasta] = useState(null)
  const envioEnCurso = useRef(false)
  const sesionActiva = useRef(null)

  useEffect(() => {
    const actualizarRuta = () => setRuta(window.location.pathname)
    window.addEventListener('popstate', actualizarRuta)
    return () => window.removeEventListener('popstate', actualizarRuta)
  }, [])

  useEffect(() => {
    if (bloqueadoHasta === null) return

    const temporizador = window.setTimeout(() => setBloqueadoHasta(null), Math.max(0, bloqueadoHasta - Date.now()))
    return () => window.clearTimeout(temporizador)
  }, [bloqueadoHasta])

  function navegar(destino) {
    if (destino === window.location.pathname) return
    window.history.pushState(null, '', destino)
    setRuta(destino)
  }

  function seguirEnlace(evento) {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return
    const enlace = evento.target.closest('a[href]')
    if (!enlace || enlace.target || enlace.download) return
    const destino = new URL(enlace.href)
    if (destino.origin !== window.location.origin || destino.search || destino.hash) return

    evento.preventDefault()
    navegar(destino.pathname)
  }

  async function ingresar(credenciales) {
    if (envioEnCurso.current || bloqueadoHasta !== null) return

    envioEnCurso.current = true
    setEnviando(true)
    setMensaje('')
    try {
      const nuevaSesion = await iniciarSesion(credenciales)
      sesionActiva.current = nuevaSesion
      setSesion(nuevaSesion)
      navegar(nuevaSesion.rol === 'asesor' ? '/solicitudes' : '/evaluacion')
    } catch (error) {
      if (error instanceof ErrorIngreso && error.bloqueadoHasta !== null) {
        setBloqueadoHasta(error.bloqueadoHasta)
      } else {
        setMensaje(error instanceof ErrorIngreso ? error.message : 'La API no está disponible. Vuelve a intentarlo.')
      }
    } finally {
      envioEnCurso.current = false
      setEnviando(false)
    }
  }

  function salir() {
    sesionActiva.current = null
    setSesion(null)
    setSolicitudParaAutorizar(null)
    navegar('/ingreso')
  }

  async function registrar(valores) {
    const sesionDeEnvio = sesion
    try {
      const solicitud = await registrarSolicitud(valores, { token: sesionDeEnvio.token })
      if (sesionActiva.current === sesionDeEnvio) setSolicitudParaAutorizar(solicitud)
      return solicitud
    } catch (error) {
      if (sesionActiva.current === sesionDeEnvio && error instanceof ErrorSolicitud && error.estado === 401) {
        salir()
        setMensaje(error.message)
      }
      throw error
    }
  }

  function limpiarAvisoIngreso() {
    setBloqueadoHasta(null)
    setMensaje('')
  }

  return (
    <div onClick={seguirEnlace}>
      <App
        ruta={ruta}
        sesion={sesion}
        alIngresar={ingresar}
        alSalir={salir}
        enviandoIngreso={enviando}
        cuentaBloqueada={bloqueadoHasta !== null}
        mensajeIngreso={mensaje}
        alCambiarUsuario={limpiarAvisoIngreso}
        alRegistrarSolicitud={sesion?.rol === 'asesor' ? registrar : undefined}
        solicitudParaAutorizar={solicitudParaAutorizar}
      />
    </div>
  )
}
