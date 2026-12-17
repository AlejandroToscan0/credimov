import { useEffect, useState } from 'react'
import CierreSolicitud from './CierreSolicitud.jsx'
import CodigoQr from './CodigoQr.jsx'
import { nombreEstado } from './estados.js'
import { moneda } from './moneda.js'
import PropuestaLeida from './PropuestaLeida.jsx'

const PENDIENTE = 'pendiente_autorizacion'
const CADA_MS = 3000

const explicaciones = {
  autorizada: 'El cliente autorizó y ya tiene su QR en el celular. El responsable de crédito lo lee y registra la propuesta.',
  con_propuesta: 'El responsable de crédito ya registró su propuesta.',
  venta_credito: 'La venta a crédito quedó registrada.',
  pago_habitual: 'La venta quedó registrada con pago habitual.',
  desistida: 'El cliente desistió de la compra.',
  sin_autorizacion: 'El cliente no autorizó la revisión. Puede pagar con las formas habituales.',
  en_revision: 'Los datos no alcanzan para evaluar. No es un crédito negado y el cliente puede pagar con las formas habituales.',
}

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
          {solicitud.propuesta && <PropuestaLeida propuesta={solicitud.propuesta} />}

          {solicitud.estado === PENDIENTE && <div className="enlace-cliente">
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
          </div>}

          {!estaEsperando(solicitud) && !CERRADAS.includes(solicitud.estado) && (
            <CierreSolicitud propuesta={solicitud.propuesta} alVender={cerrar(alVender)} alDesistir={cerrar(alDesistir)} />
          )}
        </>
      )}
      <p><a href="/solicitudes">Volver a mis solicitudes</a></p>
    </section>
  )
}
