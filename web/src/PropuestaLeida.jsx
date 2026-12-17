import { explicarPropuesta, nombreTipo } from './propuesta.js'

const respuestas = {
  aceptada: 'El cliente aceptó.',
  rechazada: 'El cliente no aceptó.',
}

export default function PropuestaLeida({ propuesta }) {
  const pendiente = propuesta.tipo === 'no_recomendado'
    ? null
    : 'Falta que el cliente responda desde su celular.'
  const respuesta = respuestas[propuesta.decision] ?? pendiente

  return (
    <div className="enlace-cliente" role="status">
      <h3>{nombreTipo(propuesta.tipo)}</h3>
      <p>{explicarPropuesta(propuesta)}</p>
      <p>Motivo: {propuesta.motivo}</p>
      {respuesta && <p><strong>{respuesta}</strong></p>}
    </div>
  )
}
