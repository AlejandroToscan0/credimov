import { useEffect, useState } from 'react'
import CierreSolicitud from './CierreSolicitud.jsx'
import CodigoQr, { CopiarCodigo } from './CodigoQr.jsx'
import { moneda } from './moneda.js'
import PropuestaLeida from './PropuestaLeida.jsx'
import Recorrido from './Recorrido.jsx'
import './solicitud.css'

const PENDIENTE = 'pendiente_autorizacion'
const CADA_MS = 3000

const CERRADAS = ['venta_credito', 'pago_habitual', 'desistida']

// Falta algo del cliente o del responsable, así que se vuelve a preguntar
export function estaEsperando({ estado, propuesta }) {
  if (estado === PENDIENTE || estado === 'autorizada') return true
  return estado === 'con_propuesta' && propuesta?.tipo !== 'no_recomendado' && !propuesta?.decision
}

export function ResumenSolicitud({ solicitud }) {
  return (
    <dl className="resumen">
      <div><dt>Cliente</dt><dd>{solicitud.cliente}</dd></div>
      <div><dt>Producto</dt><dd>{solicitud.producto}</dd></div>
      <div><dt>Monto a financiar</dt><dd>{moneda.format(solicitud.montoFinanciar)} a {solicitud.plazo} meses</dd></div>
      <div><dt>Cuota pedida</dt><dd>{moneda.format(solicitud.cuotaPedida)}</dd></div>
    </dl>
  )
}

export default function DetalleSolicitud({ id, enlaceInicial = '', alConsultar, alRenovarEnlace, alVender, alDesistir }) {
  const [solicitud, setSolicitud] = useState(null)
  const [enlace, setEnlace] = useState(enlaceInicial)
  const [error, setError] = useState('')
  const [renovando, setRenovando] = useState(false)

  const [vuelta, setVuelta] = useState(0)

  // RF-10: se pregunta cada 3 segundos, así el asesor ve la propuesta sin recargar
  useEffect(() => {
    let vigente = true
    let temporizador

    async function consultar() {
      try {
        const actual = await alConsultar(id)
        if (!vigente) return
        setSolicitud(actual)
        setError('')
        if (estaEsperando(actual)) temporizador = setTimeout(consultar, CADA_MS)
      } catch (fallo) {
        if (!vigente) return
        setError(fallo.message)
        if (fallo.estado === 0 || fallo.estado >= 500) temporizador = setTimeout(consultar, CADA_MS)
      }
    }

    consultar()
    return () => {
      vigente = false
      clearTimeout(temporizador)
    }
  }, [id, alConsultar, vuelta])

  // Después de cerrar se consulta otra vez para mostrar el estado final
  const cerrar = (accion) => async (...datos) => {
    await accion(id, ...datos)
    setVuelta((anterior) => anterior + 1)
  }

  async function renovar() {
    setRenovando(true)
    try {
      setEnlace((await alRenovarEnlace(id)).enlaceCliente)
      setError('')
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      setRenovando(false)
    }
  }

  return (
    <>
      <div className="titulo-pagina">
        <h1>{solicitud ? `Solicitud ${solicitud.numero}` : 'Solicitud'}</h1>
      </div>
      {error && <p className="aviso-error" role="alert">{error}</p>}
      {!solicitud && !error && <p role="status">Cargando la solicitud…</p>}
      {solicitud && (
        <>
          <Recorrido rol="asesor" solicitud={solicitud} propuesta={solicitud.propuesta} />

          {solicitud.estado === PENDIENTE && (
            <section className="tarjeta" aria-labelledby="titulo-enlace">
              <h2 id="titulo-enlace">Enlace para el cliente</h2>
              {enlace ? (
                <div className="enlace-qr">
                  <CodigoQr contenido={enlace} descripcion={`QR del enlace de la solicitud ${solicitud.numero}`} />
                  <div>
                    <ol>
                      <li>Pide al cliente que entre a su banco desde la app <strong>CrediMov</strong>.</li>
                      <li>La solicitud ya le llegó. También puede tocar <strong>Leer QR del almacén</strong> y apuntar a esta pantalla.</li>
                      <li>Él decide si autoriza. Esta página se actualiza sola.</li>
                    </ol>
                    <CopiarCodigo contenido={enlace} />
                    <button type="button" className="boton-secundario" onClick={renovar} disabled={renovando}>
                      {renovando ? 'Creando…' : 'Crear otro enlace'}
                    </button>
                    <p className="nota">Al crear otro, el anterior deja de funcionar. Solo lo abre el titular de la cédula registrada.</p>
                  </div>
                </div>
              ) : (
                <>
                  <p>Por seguridad el enlace solo se muestra al crearlo. Si el cliente lo perdió, crea otro.</p>
                  <button type="button" className="boton" onClick={renovar} disabled={renovando}>
                    {renovando ? 'Creando…' : 'Crear otro enlace'}
                  </button>
                </>
              )}
            </section>
          )}

          {solicitud.estado === PENDIENTE && (
            <details className="tarjeta">
              <summary>El cliente no puede o no quiere autorizar</summary>
              <CierreSolicitud alVender={cerrar(alVender)} alDesistir={cerrar(alDesistir)} />
            </details>
          )}

          {solicitud.propuesta && <PropuestaLeida propuesta={solicitud.propuesta} />}
          {!estaEsperando(solicitud) && !CERRADAS.includes(solicitud.estado) && (
            <CierreSolicitud propuesta={solicitud.propuesta} alVender={cerrar(alVender)} alDesistir={cerrar(alDesistir)} />
          )}

          <section className="tarjeta" aria-labelledby="titulo-compra">
            <h2 id="titulo-compra">Datos de la compra</h2>
            <ResumenSolicitud solicitud={solicitud} />
          </section>
        </>
      )}
      <a className="volver" href="/solicitudes">Volver a mis solicitudes</a>
    </>
  )
}
