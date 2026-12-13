import { useState } from 'react'
import { calcularMontos } from './calculoSolicitud.js'
import { validarSolicitud } from './validarSolicitud.js'
import './solicitud.css'

const moneda = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })

function mostrarMonto(centavos) {
  return centavos === null ? '—' : moneda.format(centavos / 100)
}

function CampoSolicitud({ nombre, etiqueta, error, opcional = false, ...atributos }) {
  const idError = `error-${nombre}`

  return (
    <div className="solicitud-campo">
      <label htmlFor={nombre}>{etiqueta}</label>
      <input
        id={nombre}
        name={nombre}
        required={!opcional}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        {...atributos}
      />
      {error && <span id={idError} className="solicitud-error">{error}</span>}
    </div>
  )
}

export default function SolicitudNueva() {
  const [valores, setValores] = useState({})
  const [visitados, setVisitados] = useState({})
  const { monto, cuota } = calcularMontos(valores)
  const errores = validarSolicitud(valores)

  function cambiarCampo(evento) {
    const { name, value } = evento.target
    if (name) setValores((anterior) => ({ ...anterior, [name]: value }))
  }

  function visitarCampo(evento) {
    const { name } = evento.target
    if (name) setVisitados((anterior) => ({ ...anterior, [name]: true }))
  }

  function datosCampo(nombre) {
    return {
      nombre,
      value: valores[nombre] ?? '',
      error: visitados[nombre] ? errores[nombre] : undefined,
      onChange: cambiarCampo,
      onBlur: visitarCampo,
    }
  }

  return (
    <section className="solicitud" aria-labelledby="titulo-solicitud">
      <h2 id="titulo-solicitud">Nueva solicitud de crédito</h2>

      <form onSubmit={(evento) => evento.preventDefault()}>
        <fieldset className="solicitud-grupo">
          <legend>Cliente</legend>
          <CampoSolicitud etiqueta="Cédula" inputMode="numeric" {...datosCampo('cedula')} />
          <CampoSolicitud etiqueta="Nombres y apellidos" {...datosCampo('nombre')} />
          <CampoSolicitud etiqueta="Teléfono" type="tel" {...datosCampo('telefono')} />
          <CampoSolicitud etiqueta="Correo (opcional)" type="email" opcional {...datosCampo('correo')} />
        </fieldset>

        <fieldset className="solicitud-grupo">
          <legend>Producto y monto</legend>
          <CampoSolicitud etiqueta="Producto" {...datosCampo('producto')} />
          <CampoSolicitud etiqueta="Precio de venta (USD)" type="number" min="0.01" step="0.01" {...datosCampo('precio')} />
          <CampoSolicitud etiqueta="Entrada (USD)" type="number" min="0" step="0.01" {...datosCampo('entrada')} />
          <label>
            Monto a financiar (USD)
            <output htmlFor="precio entrada">{mostrarMonto(monto)}</output>
          </label>
          <CampoSolicitud etiqueta="Plazo en meses" type="number" min="1" step="1" {...datosCampo('plazo')} />
          <label>
            Cuota referencial sin intereses (USD)
            <output htmlFor="precio entrada plazo">{mostrarMonto(cuota)}</output>
          </label>
        </fieldset>

        <div className="solicitud-acciones">
          <a href="/solicitudes">Cancelar</a>
          <button type="submit" disabled>Continuar a autorización</button>
        </div>
      </form>
    </section>
  )
}
