import { useRef, useState } from 'react'
import { moneda } from './moneda.js'
import { FORMAS_PAGO } from './propuesta.js'
import './solicitud.css'

// Última parte del proceso: la venta o que el cliente desista
export default function CierreSolicitud({ propuesta, alVender, alDesistir }) {
  const aCredito = propuesta?.decision === 'aceptada'
  const pideFormaPago = !aCredito || propuesta.diferencia > 0
  const [formaPago, setFormaPago] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const enCurso = useRef(false)

  async function ejecutar(accion) {
    if (enCurso.current) return
    enCurso.current = true
    setEnviando(true)
    setError('')
    try {
      await accion()
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      enCurso.current = false
      setEnviando(false)
    }
  }

  function vender(evento) {
    evento.preventDefault()
    if (pideFormaPago && !formaPago) {
      setError('Elige la forma de pago.')
      return
    }
    ejecutar(() => alVender({ tipo: aCredito ? 'credito' : 'habitual', ...(pideFormaPago ? { formaPago } : {}) }))
  }

  return (
    <form className="tarjeta" onSubmit={vender} aria-busy={enviando}>
      <h2>{aCredito ? 'Registrar venta a crédito' : 'Registrar venta con pago habitual'}</h2>
      {aCredito && propuesta.diferencia > 0 && <p>Cobra ahora la diferencia de <strong>{moneda.format(propuesta.diferencia)}</strong>.</p>}
      {aCredito && propuesta.diferencia === 0 && <p>El crédito cubre todo, no hay diferencia por cobrar.</p>}
      {!aCredito && <p>La compra se paga sin crédito y la solicitud se cierra.</p>}
      {pideFormaPago && (
        <fieldset className="solicitud-grupo opciones">
          <legend>Forma de pago</legend>
          {FORMAS_PAGO.map(({ valor, nombre }) => (
            <label key={valor}>
              <input type="radio" name="formaPago" value={valor} checked={formaPago === valor} onChange={() => { setFormaPago(valor); setError('') }} /> {nombre}
            </label>
          ))}
        </fieldset>
      )}
      {error && <p className="aviso-error" role="alert">{error}</p>}
      {confirmando ? (
        <div role="group" aria-label="Confirmar que el cliente desiste">
          <p>La solicitud se cierra sin venta y no se puede volver a abrir.</p>
          <div className="solicitud-acciones">
            <button type="button" className="boton-secundario" onClick={() => setConfirmando(false)} disabled={enviando}>Seguir con la compra</button>
            <button type="button" className="boton-secundario" onClick={() => ejecutar(alDesistir)} disabled={enviando}>Cerrar sin venta</button>
          </div>
        </div>
      ) : (
        <div className="solicitud-acciones">
          <button type="button" className="boton-secundario" onClick={() => setConfirmando(true)} disabled={enviando}>El cliente desiste</button>
          <button type="submit">{enviando ? 'Guardando…' : 'Registrar venta'}</button>
        </div>
      )}
    </form>
  )
}
