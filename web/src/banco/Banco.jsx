import { useCallback, useEffect, useState } from 'react'
import { MINUTOS_INACTIVIDAD, vigilarInactividad } from '../inactividad.js'
import MarcoIngreso, { CampoClave } from '../MarcoIngreso.jsx'
import '../app.css'
import '../solicitud.css'
import * as api from './api.js'
import './banco.css'
import { Capacidad, ListaSolicitudes, Movimientos, Saldo } from './Cuenta.jsx'
import SolicitudBanco from './SolicitudBanco.jsx'

const CADA_MS = 3000
const CEDULAS_PRUEBA = ['0000000001', '0000000002', '0000000003', '0000000004', '0000000005']

export function IngresoBanco({ alIngresar, mensaje, enviando = false }) {
  function enviar(evento) {
    evento.preventDefault()
    const datos = new FormData(evento.currentTarget)
    alIngresar({ cedula: datos.get('cedula').trim(), clave: datos.get('clave') })
  }

  return (
    <MarcoIngreso titulo="titulo-banco" marca="Banco Colibrí" lema="Tu cuenta y tus solicitudes de crédito en un solo lugar" nota="Banco ficticio de un proyecto académico. No uses datos reales.">
      <h1 id="titulo-banco">Entra a tu cuenta</h1>
      <p>Desde aquí autorizas al almacén y respondes a su propuesta.</p>

      <form className="ingreso-formulario" onSubmit={enviar} aria-busy={enviando}>
        {mensaje && <p className="ingreso-bloqueo" role="alert">{mensaje}</p>}

        <label htmlFor="cedula-banco">Cédula</label>
        <span className="nota" id="nota-cedula">De {CEDULAS_PRUEBA[0]} a {CEDULAS_PRUEBA.at(-1)}, son clientes de prueba</span>
        <input id="cedula-banco" name="cedula" inputMode="numeric" autoComplete="off" pattern="\d{10}" title="Son 10 dígitos" maxLength={10} disabled={enviando} aria-describedby="nota-cedula" required />

        <label htmlFor="clave-banco">Clave</label>
        <CampoClave id="clave-banco" nombre="clave" inputMode="numeric" autoComplete="off" pattern="\d{6}" title="Son 6 dígitos" maxLength={6} disabled={enviando} required />

        <button type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>

      <p><a href="/">Ir a CrediMov</a></p>
    </MarcoIngreso>
  )
}

export function PortalBanco({ cuenta, almacen, elegida, error, ocupado, porVencer = false, acciones }) {
  const vista = almacen?.solicitudes.find(({ id }) => id === elegida)

  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="cabecera-app">
        <div className="contenedor">
          <span className="marca">Banco Colibrí</span>
          <div className="sesion">
            <p><strong>{cuenta.titular}</strong>Banco ficticio</p>
            <button type="button" className="boton-claro" onClick={acciones.salir}>Cerrar sesión</button>
          </div>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="contenedor contenido">
        {error && <p className="aviso-error" role="alert">{error}</p>}
        {vista ? (
          <SolicitudBanco
            vista={vista}
            capacidad={almacen.capacidad}
            ocupado={ocupado}
            alAutorizar={(autoriza) => acciones.autorizar(vista.id, autoriza)}
            alDecidir={(acepta) => acciones.decidir(vista.id, acepta)}
            alRetirar={() => acciones.retirar(vista.id)}
            alVolver={() => acciones.elegir(null)}
          />
        ) : (
          <>
            <div className="titulo-pagina"><h1 tabIndex={-1}>Hola, {cuenta.titular.split(' ')[0]}</h1></div>
            <div className="inicio-banco">
              <Saldo cuenta={cuenta} />
              <Capacidad promedios={cuenta.promedios} capacidad={almacen?.capacidad} porcentaje={almacen?.porcentajeCuotaMaxima} />
            </div>
            {almacen && <ListaSolicitudes solicitudes={almacen.solicitudes} alElegir={acciones.elegir} />}
            {!almacen && !error && <p role="status">Buscando tus solicitudes…</p>}
            <Movimientos movimientos={cuenta.movimientos} />
          </>
        )}
      </main>
      {porVencer && (
        <p className="aviso aviso-alerta aviso-sesion" role="alert">
          Tu sesión se cierra en un minuto. Mueve el mouse o presiona una tecla para seguir.
        </p>
      )}
    </>
  )
}

export default function Banco() {
  const [sesion, setSesion] = useState(null)
  const [almacen, setAlmacen] = useState(null)
  const [elegida, setElegida] = useState(null)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [porVencer, setPorVencer] = useState(false)
  const token = sesion?.token

  const cerrar = useCallback((aviso = '') => {
    setSesion(null)
    setAlmacen(null)
    setElegida(null)
    setError('')
    setPorVencer(false)
    setMensaje(aviso)
  }, [])

  const actualizar = useCallback(async () => {
    try {
      setAlmacen(await api.consultarSolicitudes(token))
      setError('')
    } catch (fallo) {
      if (fallo.estado === 401) cerrar(fallo.message)
      else setError(fallo.message)
    }
  }, [token, cerrar])

  // Pregunta cada 3 segundos, así el cliente ve sola la propuesta
  useEffect(() => {
    if (!token) return
    actualizar()
    const temporizador = setInterval(actualizar, CADA_MS)
    return () => clearInterval(temporizador)
  }, [token, actualizar])

  useEffect(() => {
    if (!token) return
    return vigilarInactividad(() => {
      api.salir(token).catch(() => {})
      cerrar(`La sesión se cerró por ${MINUTOS_INACTIVIDAD} minutos sin actividad.`)
    }, { alAvisar: setPorVencer })
  }, [token, cerrar])

  useEffect(() => {
    document.title = `${document.querySelector('h1')?.textContent} | Banco Colibrí`
    if (token) document.querySelector('h1')?.focus()
    window.scrollTo(0, 0)
  }, [token, elegida])

  async function ingresar(datos) {
    setOcupado(true)
    setMensaje('')
    try {
      const nueva = await api.ingresar(datos)
      setSesion({ ...nueva, cuenta: await api.consultarCuenta(nueva.token) })
    } catch (fallo) {
      setMensaje(fallo.message)
    } finally {
      setOcupado(false)
    }
  }

  async function ejecutar(accion) {
    setOcupado(true)
    let fallo = ''
    try {
      await accion()
    } catch (error) {
      fallo = error.message
    }
    await actualizar()
    if (fallo) setError(fallo)
    setOcupado(false)
  }

  return (
    <div className="banco">
      {sesion ? (
        <PortalBanco
          cuenta={sesion.cuenta}
          almacen={almacen}
          elegida={elegida}
          error={error}
          ocupado={ocupado}
          porVencer={porVencer}
          acciones={{
            elegir: setElegida,
            autorizar: (id, autoriza) => ejecutar(() => api.autorizar(token, id, autoriza)),
            decidir: (id, acepta) => ejecutar(() => api.decidir(token, id, acepta)),
            retirar: (id) => ejecutar(() => api.retirar(token, id)),
            salir: () => { api.salir(token).catch(() => {}); cerrar() },
          }}
        />
      ) : (
        <IngresoBanco alIngresar={ingresar} mensaje={mensaje} enviando={ocupado} />
      )}
    </div>
  )
}
