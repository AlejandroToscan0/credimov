import EtiquetaEstado from './EtiquetaEstado.jsx'
import { explicarPropuesta, nombreTipo } from './propuesta.js'
import './solicitud.css'

const respuestas = {
  aceptada: ['bien', 'El cliente aceptó'],
  rechazada: ['alto', 'El cliente no aceptó'],
}

export default function PropuestaLeida({ propuesta }) {
  const pendiente = propuesta.tipo === 'no_recomendado' ? null : ['espera', 'Falta la respuesta del cliente']
  const respuesta = respuestas[propuesta.decision] ?? pendiente

  return (
    <section className="tarjeta" aria-labelledby="titulo-propuesta" role="status">
      <h2 id="titulo-propuesta">{nombreTipo(propuesta.tipo)}</h2>
      <p>{explicarPropuesta(propuesta)}</p>
      <p>Motivo: {propuesta.motivo}</p>
      {respuesta && <EtiquetaEstado tono={respuesta[0]}>{respuesta[1]}</EtiquetaEstado>}
    </section>
  )
}
