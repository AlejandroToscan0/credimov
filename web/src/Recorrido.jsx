import Icono from './Icono.jsx'
import { leerRecorrido, PASOS, situacion } from './recorrido.js'

const iconoTurno = { espera: 'reloj', bien: 'bien', info: 'info', alto: 'alto' }
const lectura = { hecho: 'listo', actual: 'en curso', falta: 'pendiente', detenido: 'se detuvo aquí' }

// Dice en qué va la solicitud y quién tiene que hacer algo
export default function Recorrido({ solicitud, propuesta, qrLeido, rol }) {
  const avance = leerRecorrido({ estado: solicitud.estado, propuesta, qrLeido, rol })

  return (
    <>
      <ol className="recorrido" aria-label="Avance de la solicitud">
        {PASOS.map((nombre, indice) => {
          const como = situacion(indice, avance)
          return (
            <li key={nombre} className={como} aria-current={como === 'actual' ? 'step' : undefined}>
              <span className="punto" aria-hidden="true">
                {como === 'hecho' ? <Icono nombre="visto" /> : como === 'detenido' ? <Icono nombre="equis" /> : indice + 1}
              </span>
              <span className="nombre">{nombre}<span className="solo-lector">, {lectura[como]}</span></span>
            </li>
          )
        })}
      </ol>
      <div className={`turno turno-${avance.tono}`} role="status">
        <Icono nombre={iconoTurno[avance.tono]} />
        <div>
          <p><strong>{avance.titulo}</strong></p>
          <p>{avance.detalle}</p>
          {solicitud.motivoRevision && <p>Motivo: {solicitud.motivoRevision}.</p>}
        </div>
      </div>
    </>
  )
}
