import { useState } from 'react'
import './autorizacion.css'

export default function AutorizacionCliente({ solicitud, alAutorizar }) {
  const [consentimiento, setConsentimiento] = useState(false)
  const solicitudDisponible = Boolean(solicitud)
  const callbackDisponible = typeof alAutorizar === 'function'
  const puedeAutorizar = solicitudDisponible && callbackDisponible

  function enviarAutorizacion(evento) {
    evento.preventDefault()
    if (!consentimiento || !puedeAutorizar) return

    alAutorizar(solicitud)
  }

  return (
    <section className="autorizacion" aria-labelledby="titulo-autorizacion">
      <h2 id="titulo-autorizacion">Autorización para revisar movimientos</h2>
      <p>
        Antes de continuar, el cliente debe conocer para qué se usarán sus datos y decidir libremente.
      </p>

      <div className="autorizacion-resumen" role="note">
        <span>Solicitud de crédito</span>
        <strong>{solicitud?.producto ?? 'Pendiente de registro'}</strong>
        <p>
          {solicitudDisponible
            ? 'La solicitud está disponible en esta sesión para registrar la decisión del cliente.'
            : 'Primero registra la solicitud para continuar con la autorización.'}
        </p>
      </div>

      <div className="autorizacion-informacion" role="note">
        <h3>Consentimiento informado</h3>
        <ul>
          <li>La finalidad es evaluar únicamente esta solicitud de crédito comercial.</li>
          <li>Se revisará un resumen de movimientos de los últimos tres meses.</li>
          <li>En este prototipo académico se usan movimientos simulados y datos ficticios.</li>
          <li>El responsable de crédito verá el resumen autorizado para preparar una propuesta.</li>
        </ul>
      </div>

      <form onSubmit={enviarAutorizacion}>
        <label className="autorizacion-eleccion">
          <input
            type="checkbox"
            name="autorizaMovimientos"
            checked={consentimiento}
            onChange={(evento) => setConsentimiento(evento.target.checked)}
          />
          Autorizo la revisión del resumen de movimientos de los últimos tres meses.
        </label>

        {!solicitudDisponible && (
          <p className="autorizacion-pendiente" role="status">
            Registre primero la solicitud para habilitar esta decisión.
          </p>
        )}

        {solicitudDisponible && !callbackDisponible && (
          <p className="autorizacion-pendiente" role="status">
            La solicitud ya está registrada, pero el endpoint de autorización todavía no está disponible. Ninguna decisión se enviará desde esta pantalla.
          </p>
        )}

        <div className="autorizacion-acciones">
          <a href="/solicitudes/nueva">Volver a la solicitud</a>
          <button type="submit" disabled={!consentimiento || !puedeAutorizar}>
            Autorizar y continuar
          </button>
        </div>
      </form>
    </section>
  )
}
