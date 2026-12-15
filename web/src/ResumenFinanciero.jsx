import GraficoTresMeses from './GraficoTresMeses.jsx'
import './resumen.css'

const moneda = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })
const indicadores = [
  { clave: 'promedioIngresos', titulo: 'Ingresos recurrentes', detalle: 'Promedio mensual' },
  { clave: 'promedioGastosFijos', titulo: 'Gastos fijos', detalle: 'Promedio mensual' },
  { clave: 'disponibleMensual', titulo: 'Disponible mensual' },
  { clave: 'cuotaMaxima', titulo: 'Cuota máxima sugerida' },
]

export default function ResumenFinanciero({ resumen }) {
  return (
    <section className="resumen-financiero" aria-labelledby="titulo-resumen">
      <h2 id="titulo-resumen">Resumen financiero</h2>
      {!resumen && <p role="status">Aún no hay un resumen autorizado disponible.</p>}

      <dl className="resumen-tarjetas">
        {indicadores.map(({ clave, titulo, detalle }) => (
          <div key={clave} className="resumen-tarjeta">
            <dt>{titulo}</dt>
            <dd>
              {Number.isFinite(resumen?.[clave]) ? moneda.format(resumen[clave]) : <span aria-label="Sin datos">—</span>}
              {detalle && <small>{detalle}</small>}
            </dd>
          </div>
        ))}
      </dl>
      <GraficoTresMeses meses={resumen?.meses} />
    </section>
  )
}
