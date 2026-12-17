import { useEffect, useState } from 'react'
import CodigoQr from './CodigoQr.jsx'
import { nombreEstado } from './estados.js'
import { moneda } from './moneda.js'

const PENDIENTE = 'pendiente_autorizacion'
const CADA_MS = 3000

const explicaciones = {
  autorizada: 'El cliente autorizó y ya tiene su QR de acreditación en el celular.',
  sin_autorizacion: 'El cliente no autorizó la revisión. Puede pagar con las formas habituales.',
  en_revision: 'Los datos no alcanzan para evaluar. No es un crédito negado y el cliente puede pagar con las formas habituales.',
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

export default function DetalleSolicitud({ id, enlaceInicial = '', alConsultar, alRenovarEnlace }) {
  const [solicitud, setSolicitud] = useState(null)
  const [enlace, setEnlace] = useState(enlaceInicial)
  const [error, setError] = useState('')
  const [renovando, setRenovando] = useState(false)

  // Mientras el cliente no responde se vuelve a preguntar cada 3 segundos
  useEffect(() => {
    let vigente = true
    let temporizador

    async function consultar() {
      try {
        const actual = await alConsultar(id)
        if (!vigente) return
        setSolicitud(actual)
        setError('')
        if (actual.estado === PENDIENTE) temporizador = setTimeout(consultar, CADA_MS)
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
  }, [id, alConsultar])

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
    <section className="solicitud" aria-labelledby="titulo-detalle">
      <h2 id="titulo-detalle">{solicitud ? `Solicitud ${solicitud.numero}` : 'Solicitud'}</h2>
      {error && <p className="solicitud-error" role="alert">{error}</p>}
      {!solicitud && !error && <p role="status">Cargando…</p>}
      {solicitud && (
        <>
          <p role="status">Estado: <strong>{nombreEstado(solicitud.estado)}</strong></p>
          <ResumenSolicitud solicitud={solicitud} />
          {solicitud.estado !== PENDIENTE && <p>{explicaciones[solicitud.estado]}</p>}
          {solicitud.motivoRevision && <p>Motivo: {solicitud.motivoRevision}.</p>}

          <div className="enlace-cliente">
            <h3>Enlace del cliente</h3>
            {enlace ? (
              <>
                <p>Pide al cliente que lo lea con la app CrediMov. La autorización la da él desde su celular.</p>
                <CodigoQr contenido={enlace} descripcion={`QR del enlace de la solicitud ${solicitud.numero}`} />
              </>
            ) : (
              <p>Por seguridad el enlace solo se muestra al crearlo. Si el cliente lo perdió, crea otro.</p>
            )}
            <button type="button" className="boton-secundario" onClick={renovar} disabled={renovando}>
              {renovando ? 'Creando…' : 'Crear otro enlace'}
            </button>
            <p className="nota">Al crear otro, el anterior deja de funcionar.</p>
          </div>
        </>
      )}
      <p><a href="/solicitudes">Volver a mis solicitudes</a></p>
    </section>
  )
}
