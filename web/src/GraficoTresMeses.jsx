const moneda = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })
const mesLargo = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const mesCorto = new Intl.DateTimeFormat('es-EC', { month: 'short', timeZone: 'UTC' })
const series = [
  { clave: 'ingresosRecurrentes', titulo: 'Ingresos recurrentes', color: 'ingresos' },
  { clave: 'gastosFijos', titulo: 'Gastos fijos', color: 'gastos' },
]

function esImporte(valor) {
  return Number.isFinite(valor) && valor >= 0
}

function prepararMeses(meses) {
  if (!Array.isArray(meses)) return []

  const porPeriodo = new Map()
  for (const item of meses) {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(item?.mes)) porPeriodo.set(item.mes, item)
  }
  return Array.from(porPeriodo.values()).sort((a, b) => a.mes.localeCompare(b.mes)).slice(-3)
}

export default function GraficoTresMeses({ meses }) {
  const datos = prepararMeses(meses)
  const importes = datos.flatMap((mes) => series.map(({ clave }) => mes[clave])).filter(esImporte)
  if (!importes.length) {
    return (
      <section className="resumen-grafico" aria-labelledby="titulo-grafico">
        <h3 id="titulo-grafico">Ingresos y gastos fijos por mes</h3>
        <p>Aún no hay valores mensuales autorizados para mostrar.</p>
      </section>
    )
  }

  const escala = Math.max(1, ...importes)
  return (
    <section className="resumen-grafico" aria-labelledby="titulo-grafico">
      <h3 id="titulo-grafico">Ingresos y gastos fijos por mes</h3>
      {datos.length < 3 && <p>Hay datos para {datos.length} de los 3 meses.</p>}

      <div aria-hidden="true">
        <p className="grafico-escala">Escala de {moneda.format(0)} a {moneda.format(escala)}</p>
        <div className="grafico-meses">
          {datos.map((mes) => (
            <div key={mes.mes} className="grafico-mes">
              <div className="grafico-barras">
                {series.map(({ clave, color }) => (
                  <div key={clave} className="grafico-columna">
                    {esImporte(mes[clave]) && (
                      <div className={`grafico-barra grafico-${color}`} style={{ height: `${mes[clave] / escala * 100}%` }} />
                    )}
                  </div>
                ))}
              </div>
              <span>{mesCorto.format(new Date(`${mes.mes}-01T00:00:00Z`))}</span>
            </div>
          ))}
        </div>
        <ul className="grafico-leyenda">
          {series.map(({ clave, titulo, color }) => (
            <li key={clave}><span className={`grafico-muestra grafico-${color}`} />{titulo}</li>
          ))}
        </ul>
      </div>

      <div className="grafico-tabla">
        <table>
          <caption>Valores mensuales del gráfico</caption>
          <thead>
            <tr>
              <th scope="col">Mes</th>
              {series.map(({ clave, titulo }) => <th key={clave} scope="col">{titulo}</th>)}
            </tr>
          </thead>
          <tbody>
            {datos.map((mes) => (
              <tr key={mes.mes}>
                <th scope="row">{mesLargo.format(new Date(`${mes.mes}-01T00:00:00Z`))}</th>
                {series.map(({ clave }) => (
                  <td key={clave}>{esImporte(mes[clave]) ? moneda.format(mes[clave]) : 'Sin datos'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
