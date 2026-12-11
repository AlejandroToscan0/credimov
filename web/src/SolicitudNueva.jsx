import './solicitud.css'

export default function SolicitudNueva() {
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
            <input name="precio" type="number" step="0.01" />
          </label>
          <label>
            Entrada (USD)
            <input name="entrada" type="number" step="0.01" />
          </label>
          <label>
            Monto a financiar (USD)
            <output>—</output>
          </label>
          <label>
            Plazo en meses
            <input name="plazo" type="number" />
          </label>
          <label>
            Cuota referencial sin intereses (USD)
            <output>—</output>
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
