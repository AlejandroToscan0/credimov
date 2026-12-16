import { useCallback, useEffect, useState } from 'react'
import { nombreEstado } from './estados.js'
import { moneda } from './moneda.js'
import './solicitud.css'

export default function Evaluaciones({ alListar, alVerificar }) {
  const [evaluaciones, setEvaluaciones] = useState(null)
  const [errorLista, setErrorLista] = useState('')
  const [contenido, setContenido] = useState('')
  const [verificando, setVerificando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    alListar?.()
      .then((lista) => vigente && setEvaluaciones(lista))
      .catch((fallo) => vigente && setErrorLista(fallo.message))
    return () => { vigente = false }
  }, [alListar])

  // Si el QR es válido se abre la evaluación
  const verificar = useCallback(async (codigo) => {
    setError('')
    if (!codigo.trim()) {
      setError('Lee o pega el código del cliente.')
      return
    }
    setVerificando(true)
    try {
      await alVerificar(codigo.trim())
    } catch (fallo) {
      setError(fallo.message)
      setVerificando(false)
    }
  }, [alVerificar])

  function enviar(evento) {
    evento.preventDefault()
    if (!verificando) verificar(contenido)
  }

  return (
    <section className="solicitud" aria-labelledby="titulo-evaluacion">
      <h2 id="titulo-evaluacion">Evaluación</h2>
      <form className="enlace-cliente" onSubmit={enviar} aria-busy={verificando}>
        <h3>Leer el QR del cliente</h3>
        <p>El cliente lo tiene en su celular después de autorizar. Cada QR se puede leer una sola vez.</p>
        <div className="solicitud-campo campo-codigo">
          <label htmlFor="contenido">Código del cliente</label>
          <input
            id="contenido"
            value={contenido}
            onChange={(evento) => setContenido(evento.target.value)}
            autoComplete="off"
            spellCheck="false"
            readOnly={verificando}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'error-contenido' : undefined}
          />
          {error && <span id="error-contenido" className="solicitud-error" role="alert">{error}</span>}
        </div>
        <div className="solicitud-acciones">
          <button type="submit">{verificando ? 'Verificando…' : 'Verificar código'}</button>
        </div>
      </form>

      <h3>Solicitudes leídas</h3>
      {errorLista && <p className="solicitud-error" role="alert">{errorLista}</p>}
      {!errorLista && !evaluaciones && <p role="status">Cargando…</p>}
      {evaluaciones?.length === 0 && <p>Todavía no hay ninguna. Aparecen aquí cuando lees el QR.</p>}
      {evaluaciones?.length > 0 && (
        <div className="tabla">
          <table>
            <thead>
              <tr><th>Número</th><th>Cliente</th><th>Producto</th><th className="numero">Cuota pedida</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {evaluaciones.map((solicitud) => (
                <tr key={solicitud.id}>
                  <td><a href={`/evaluacion/${solicitud.id}`}>{solicitud.numero}</a></td>
                  <td>{solicitud.cliente}</td>
                  <td>{solicitud.producto}</td>
                  <td className="numero">{moneda.format(solicitud.cuotaPedida)}</td>
                  <td>{solicitud.estado === 'autorizada' ? 'Falta la propuesta' : nombreEstado(solicitud.estado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
