import { useState } from 'react'
import { calcularMontos } from './calculoSolicitud.js'
import './solicitud.css'

const moneda = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })

function mostrarMonto(centavos) {
  return centavos === null ? '—' : moneda.format(centavos / 100)
}

export default function SolicitudNueva() {
  const [compra, setCompra] = useState({ precio: '', entrada: '', plazo: '' })
  const { monto, cuota } = calcularMontos(compra)

  function cambiarCompra(evento) {
    const { name, value } = evento.target
    setCompra((anterior) => ({ ...anterior, [name]: value }))
  }

  return (
    <section className="solicitud" aria-labelledby="titulo-solicitud">
      <h2 id="titulo-solicitud">Nueva solicitud de crédito</h2>

      <form onSubmit={(evento) => evento.preventDefault()}>
        <fieldset className="solicitud-grupo">
          <legend>Cliente</legend>
          <label>
            Cédula
            <input name="cedula" inputMode="numeric" />
          </label>
          <label>
            Nombres y apellidos
            <input name="nombre" />
          </label>
          <label>
            Teléfono
            <input name="telefono" type="tel" />
          </label>
          <label>
            Correo (opcional)
            <input name="correo" type="email" />
          </label>
        </fieldset>

        <fieldset className="solicitud-grupo">
          <legend>Producto y monto</legend>
          <label>
            Producto
            <input name="producto" />
          </label>
          <label>
            Precio de venta (USD)
            <input id="precio" name="precio" type="number" step="0.01" value={compra.precio} onChange={cambiarCompra} />
          </label>
          <label>
            Entrada (USD)
            <input id="entrada" name="entrada" type="number" step="0.01" value={compra.entrada} onChange={cambiarCompra} />
          </label>
          <label>
            Monto a financiar (USD)
            <output htmlFor="precio entrada">{mostrarMonto(monto)}</output>
          </label>
          <label>
            Plazo en meses
            <input id="plazo" name="plazo" type="number" value={compra.plazo} onChange={cambiarCompra} />
          </label>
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
