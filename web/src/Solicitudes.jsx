import { useEffect, useState } from 'react'
import { nombreEstado } from './estados.js'
import { moneda } from './moneda.js'

export default function Solicitudes({ alListar }) {
  const [solicitudes, setSolicitudes] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    alListar()
      .then((lista) => vigente && setSolicitudes(lista))
      .catch((fallo) => vigente && setError(fallo.message))
    return () => { vigente = false }
  }, [alListar])

  return (
    <section className="solicitud" aria-labelledby="titulo-solicitudes">
      <h2 id="titulo-solicitudes">Mis solicitudes</h2>
      {error && <p className="solicitud-error" role="alert">{error}</p>}
      {!error && !solicitudes && <p role="status">Cargando…</p>}
      {solicitudes?.length === 0 && (
        <p>Todavía no registras solicitudes. <a href="/solicitudes/nueva">Registrar la primera</a></p>
      )}
      {solicitudes?.length > 0 && (
        <div className="tabla">
          <table>
            <thead>
              <tr><th>Número</th><th>Cliente</th><th>Producto</th><th className="numero">Cuota pedida</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {solicitudes.map((solicitud) => (
                <tr key={solicitud.id}>
                  <td><a href={`/solicitudes/${solicitud.id}`}>{solicitud.numero}</a></td>
                  <td>{solicitud.cliente}</td>
                  <td>{solicitud.producto}</td>
                  <td className="numero">{moneda.format(solicitud.cuotaPedida)}</td>
                  <td>{nombreEstado(solicitud.estado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
