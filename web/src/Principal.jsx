import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import App from './App.jsx'
import Banco from './banco/Banco.jsx'
import * as api from './clienteApi.js'
import { MINUTOS_INACTIVIDAD, vigilarInactividad } from './inactividad.js'
import { inicioDe } from './MenuRol.jsx'

export default function Principal() {
  const [ruta, setRuta] = useState(window.location.pathname)
  const [sesion, setSesion] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [enlaceReciente, setEnlaceReciente] = useState(null)
  const [bloqueadoHasta, setBloqueadoHasta] = useState(null)
  const [porVencer, setPorVencer] = useState(false)
  const envioEnCurso = useRef(false)
  const rutaAnterior = useRef(ruta)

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

  // Al cambiar de página el foco va al título, para que quien usa teclado o
  // lector de pantalla sepa dónde quedó
  useEffect(() => {
    const titulo = document.querySelector('h1')
    if (titulo) document.title = titulo.textContent === 'CrediMov' ? 'CrediMov' : `${titulo.textContent} | ${ruta === '/banco' ? 'Banco Colibrí' : 'CrediMov'}`
    if (rutaAnterior.current === ruta) return
    rutaAnterior.current = ruta
    window.scrollTo(0, 0)
    titulo?.setAttribute('tabindex', '-1')
    titulo?.focus({ preventScroll: true })
  }, [ruta])

  const navegar = useCallback((destino) => {
    if (destino === window.location.pathname) return
    window.history.pushState(null, '', destino)
    setRuta(destino)
  }, [])

  const salir = useCallback((aviso = '') => {
    setSesion(null)
    setEnlaceReciente(null)
    setPorVencer(false)
    setMensaje(aviso)
    navegar('/ingreso')
  }, [navegar])

  useEffect(() => {
    if (!sesion) return
    return vigilarInactividad(
      () => salir(`La sesión se cerró por ${MINUTOS_INACTIVIDAD} minutos sin actividad.`),
      { alAvisar: setPorVencer },
    )
  }, [sesion, salir])

  const acciones = useMemo(() => {
    // Agrega el token y, si la API ya no lo acepta, vuelve al ingreso
    const conSesion = (funcion) => async (...datos) => {
      try {
        return await funcion(...datos, { token: sesion?.token })
      } catch (error) {
        if (error.estado === 401) salir(error.message)
        throw error
      }
    }
    const registrar = conSesion(api.registrarSolicitud)
    const renovar = conSesion(api.renovarEnlace)
    const verificar = conSesion(api.verificarQr)

    return {
      listarSolicitudes: conSesion(api.listarSolicitudes),
      consultarSolicitud: conSesion(api.consultarSolicitud),
      registrarVenta: conSesion(api.registrarVenta),
      registrarDesistimiento: conSesion(api.registrarDesistimiento),
      listarEvaluaciones: conSesion(api.listarEvaluaciones),
      consultarEvaluacion: conSesion(api.consultarEvaluacion),
      registrarPropuesta: conSesion(api.registrarPropuesta),
      listarCuentas: conSesion(api.listarCuentas),
      crearCuenta: conSesion(api.crearCuenta),
      cambiarEstadoCuenta: conSesion(api.cambiarEstadoCuenta),
      activarCuenta: (datos) => api.activarCuenta(datos),
      reenviarCodigo: (correo) => api.reenviarCodigo(correo),
      async renovarEnlace(id) {
        const { enlaceCliente } = await renovar(id)
        setEnlaceReciente({ id, enlaceCliente })
        return { enlaceCliente }
      },
      async verificarQr(contenido) {
        const { solicitud } = await verificar(contenido)
        navegar(`/evaluacion/${solicitud.id}`)
      },
      async registrarSolicitud(valores) {
        const solicitud = await registrar(valores)
        setEnlaceReciente({ id: solicitud.id, enlaceCliente: solicitud.enlaceCliente })
        navegar(`/solicitudes/${solicitud.id}`)
      },
    }
  }, [sesion, salir, navegar])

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
      const nuevaSesion = await api.iniciarSesion(credenciales)
      setSesion({ ...nuevaSesion, usuario: credenciales.usuario.trim() })
      navegar(inicioDe(nuevaSesion.rol))
    } catch (error) {
      if (error instanceof api.ErrorIngreso && error.bloqueadoHasta !== null) {
        setBloqueadoHasta(error.bloqueadoHasta)
      } else {
        setMensaje(error instanceof api.ErrorIngreso ? error.message : 'La API no está disponible. Vuelve a intentarlo.')
      }
    } finally {
      envioEnCurso.current = false
      setEnviando(false)
    }
  }

  function limpiarAvisoIngreso() {
    setBloqueadoHasta(null)
    setMensaje('')
  }

  // El banco es otro sistema, con su propia sesión. Aquí solo comparte la página.
  if (ruta === '/banco') return <div onClick={seguirEnlace}><Banco /></div>

  return (
    <div onClick={seguirEnlace}>
      <App
        ruta={ruta}
        sesion={sesion}
        alIngresar={ingresar}
        alSalir={() => salir()}
        enviandoIngreso={enviando}
        cuentaBloqueada={bloqueadoHasta !== null}
        mensajeIngreso={mensaje}
        alCambiarUsuario={limpiarAvisoIngreso}
        acciones={acciones}
        enlaceReciente={enlaceReciente}
        porVencer={porVencer}
      />
    </div>
  )
}
