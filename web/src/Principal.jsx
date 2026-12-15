import { useEffect, useRef, useState } from 'react'
import App from './App.jsx'
import { ErrorIngreso, iniciarSesion } from './clienteApi.js'

export default function Principal() {
  const [ruta, setRuta] = useState(window.location.pathname)
  const [sesion, setSesion] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [bloqueadoHasta, setBloqueadoHasta] = useState(null)
  const envioEnCurso = useRef(false)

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
    setSesion(null)
    navegar('/ingreso')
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
      />
    </div>
  )
}
