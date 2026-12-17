import { moneda } from '../moneda.js'
import EtiquetaEstado from '../EtiquetaEstado.jsx'
import { PASOS_CLIENTE, pasoDe } from './paso.js'

const USOS = {
  ingreso_recurrente: 'Ingreso fijo',
  gasto_fijo: 'Gasto fijo',
  duplicado: 'Repetido, no cuenta',
  cuenta_propia: 'Entre tus cuentas, no cuenta',
  otro: 'Otro',
}

// Los movimientos no tienen hora, son de un día. Con UTC no se corre la fecha.
const dia = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export function Saldo({ cuenta }) {
  return (
    <section className="cuentas-compra saldo" aria-labelledby="titulo-saldo">
      <h2 id="titulo-saldo">Cuenta de ahorros</h2>
      <dl>
        <div className="total"><dt>Saldo disponible</dt><dd>{moneda.format(cuenta.saldo)}</dd></div>
      </dl>
      <p>Número {cuenta.numero}</p>
    </section>
  )
}

// La misma cuenta de la RN-01, paso a paso, para que el cliente la entienda
export function Capacidad({ promedios, capacidad, porcentaje }) {
  const queda = Math.max(promedios.ingresos - promedios.gastosFijos, 0)

  return (
    <section className="tarjeta" aria-labelledby="titulo-capacidad">
      <h2 id="titulo-capacidad">Cuánto podrías pagar al mes</h2>
      <dl className="cuentas-mes">
        <div><dt>Tus ingresos fijos, en promedio</dt><dd>{moneda.format(promedios.ingresos)}</dd></div>
        <div><dt>Menos tus gastos fijos</dt><dd>{moneda.format(promedios.gastosFijos)}</dd></div>
        <div><dt>Te quedan</dt><dd>{moneda.format(queda)}</dd></div>
        {capacidad?.resultado === 'acreditada' && (
          <div className="resultado"><dt>Cuota máxima, el {porcentaje} %</dt><dd>{moneda.format(capacidad.cuotaMaxima)}</dd></div>
        )}
      </dl>
      {capacidad?.resultado === 'revision' && (
        <p className="aviso aviso-alerta">{capacidad.motivo}. Tu caso pasaría a revisión, no es un crédito negado.</p>
      )}
      <p className="nota">El almacén solo recibe la cuota máxima, y solo si tú autorizas. Nunca ve este detalle.</p>
    </section>
  )
}

export function ListaSolicitudes({ solicitudes, alElegir }) {
  return (
    <section aria-labelledby="titulo-solicitudes">
      <h2 id="titulo-solicitudes" className="subtitulo">Solicitudes de crédito</h2>
      {solicitudes.length === 0 ? (
        <div className="vacio"><p>No tienes solicitudes. Cuando un almacén registre una con tu cédula, aparece aquí.</p></div>
      ) : (
        <ul className="solicitudes-banco">
          {solicitudes.map((vista) => {
            const { etiqueta, tono, teToca } = PASOS_CLIENTE[pasoDe(vista)]
            return (
              <li key={vista.id}>
                <button type="button" onClick={() => alElegir(vista.id)} className={teToca ? 'te-toca' : undefined}>
                  <span><strong>{vista.solicitud.producto}</strong><small>{vista.solicitud.numero}, cuota de {moneda.format(vista.solicitud.cuotaPedida)}</small></span>
                  <EtiquetaEstado tono={tono}>{etiqueta}</EtiquetaEstado>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export function Movimientos({ movimientos }) {
  return (
    <section aria-labelledby="titulo-movimientos">
      <h2 id="titulo-movimientos" className="subtitulo">Movimientos de los últimos tres meses</h2>
      <div className="tabla">
        <table>
          <thead>
            <tr><th scope="col">Fecha</th><th scope="col">Descripción</th><th scope="col">Cómo cuenta</th><th scope="col" className="numero">Monto</th></tr>
          </thead>
          <tbody>
            {movimientos.map(({ id, fecha, tipo, descripcion, monto, uso }) => (
              <tr key={id}>
                <td data-titulo="Fecha">{dia.format(new Date(fecha))}</td>
                <td data-titulo="Descripción">{descripcion ?? 'Sin descripción'}</td>
                <td data-titulo="Cómo cuenta">{USOS[uso]}</td>
                <td data-titulo="Monto" className={tipo === 'ingreso' ? 'numero entra' : 'numero'}>{tipo === 'ingreso' ? '+' : '−'}{moneda.format(monto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
