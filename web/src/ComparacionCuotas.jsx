import { moneda } from './moneda.js'

// La barra más larga es la cuota mayor, así se ve de un vistazo si alcanza
export default function ComparacionCuotas({ maxima, pedida, propuesta = null }) {
  const filas = [
    { nombre: 'Cuota máxima del cliente', valor: maxima, clase: 'maxima' },
    { nombre: 'Cuota que pide', valor: pedida },
    ...(propuesta === null ? [] : [{ nombre: 'Cuota de tu propuesta', valor: propuesta }]),
  ]
  const mayor = Math.max(...filas.map(({ valor }) => valor), 1)

  return (
    <dl className="comparacion">
      {filas.map(({ nombre, valor, clase }) => {
        const pasada = !clase && valor > maxima
        return (
          <div key={nombre} className={clase ?? (pasada ? 'pasada' : undefined)}>
            <dt>{nombre}{pasada && <span className="solicitud-error"> pasa la máxima</span>}</dt>
            <dd>{moneda.format(valor)}</dd>
            <dd className="barra" aria-hidden="true"><span style={{ width: `${(valor / mayor) * 100}%` }} /></dd>
          </div>
        )
      })}
    </dl>
  )
}
