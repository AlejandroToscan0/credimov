import { useState } from 'react'
import './autorizacion.css'

export function EstadoSinAutorizacion() {
  return (
    <div className="autorizacion-negativa" role="status">
      <h3>Sin autorización de movimientos</h3>
      <p>
        El cliente decidió no autorizar la revisión. La evaluación de crédito no continuará y no se consultarán movimientos.
      </p>
      <p>
        El asesor puede seguir con el pago habitual del almacén, fuera de la evaluación de CrediMov.
      </p>
      <p className="autorizacion-integracion">
        Esta decisión todavía no se guarda porque la API de autorización está pendiente de integración.
      </p>
      <a href="/solicitudes">Continuar con pago habitual</a>
    </div>
  )
}

export default function AutorizacionCliente({ solicitud, alAutorizar }) {
  const [decision, setDecision] = useState('')
  const solicitudDisponible = Boolean(solicitud)
  const callbackDisponible = typeof alAutorizar === 'function'
  const puedeAutorizar = decision === 'autoriza' && solicitudDisponible && callbackDisponible

  function enviarAutorizacion(evento) {
    evento.preventDefault()
    if (!puedeAutorizar) return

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
        <fieldset className="autorizacion-decision">
          <legend>Decisión del cliente</legend>
          <label className="autorizacion-eleccion">
            <input
              type="radio"
              name="decisionAutorizacion"
              value="autoriza"
              checked={decision === 'autoriza'}
              disabled={!solicitudDisponible}
              onChange={(evento) => setDecision(evento.target.value)}
            />
            <span>
              <strong>Sí autoriza</strong>
              Permite revisar el resumen de movimientos de los últimos tres meses.
            </span>
          </label>

          <label className="autorizacion-eleccion autorizacion-eleccion-negativa">
            <input
              type="radio"
              name="decisionAutorizacion"
              value="noAutoriza"
              checked={decision === 'noAutoriza'}
              disabled={!solicitudDisponible}
              onChange={(evento) => setDecision(evento.target.value)}
            />
            <span>
              <strong>No autoriza</strong>
              Continúa con el pago habitual sin evaluar movimientos en CrediMov.
            </span>
          </label>
        </fieldset>

        {decision === 'noAutoriza' && <EstadoSinAutorizacion />}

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
          <button type="submit" disabled={!puedeAutorizar}>
            Autorizar y continuar
          </button>
        </div>
      </form>
    </section>
  )
}
