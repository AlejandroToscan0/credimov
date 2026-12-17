import { useEffect, useState } from 'react'
import { nombreEstado, tonoEstado } from './estados.js'
import EtiquetaEstado from './EtiquetaEstado.jsx'
import Icono from './Icono.jsx'
import { moneda } from './moneda.js'

// La usan el asesor y el responsable. Solo cambia a dónde lleva cada fila.
export function TablaSolicitudes({ solicitudes, base, nombrar = nombreEstado }) {
  return (
    <div className="tabla">
      <table>
        <thead>
          <tr><th scope="col">Número</th><th scope="col">Cliente</th><th scope="col">Producto</th><th scope="col" className="numero">Cuota pedida</th><th scope="col">Estado</th></tr>
        </thead>
        <tbody>
          {solicitudes.map((solicitud) => (
            <tr key={solicitud.id}>
              <td data-titulo="Número"><a href={`${base}/${solicitud.id}`}>{solicitud.numero}</a></td>
              <td data-titulo="Cliente">{solicitud.cliente}</td>
              <td data-titulo="Producto">{solicitud.producto}</td>
              <td data-titulo="Cuota pedida" className="numero">{moneda.format(solicitud.cuotaPedida)}</td>
              <td data-titulo="Estado"><EtiquetaEstado tono={tonoEstado(solicitud.estado)}>{nombrar(solicitud.estado)}</EtiquetaEstado></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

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
    <>
      <div className="titulo-pagina">
        <h1>Mis solicitudes</h1>
        {solicitudes?.length > 0 && <a className="boton" href="/solicitudes/nueva"><Icono nombre="mas" />Registrar solicitud</a>}
      </div>
      {error && <p className="aviso-error" role="alert">{error}</p>}
      {!error && !solicitudes && <p role="status">Cargando solicitudes…</p>}
      {solicitudes?.length === 0 && (
        <div className="vacio">
          <h2>Todavía no registras solicitudes</h2>
          <p>Empieza con los datos del cliente y del producto. Después él autoriza desde su celular.</p>
          <a className="boton" href="/solicitudes/nueva"><Icono nombre="mas" />Registrar la primera</a>
        </div>
      )}
      {solicitudes?.length > 0 && <TablaSolicitudes solicitudes={solicitudes} base="/solicitudes" />}
    </>
  )
}
