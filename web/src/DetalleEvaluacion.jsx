import { useEffect, useState } from 'react'
import { ResumenSolicitud } from './DetalleSolicitud.jsx'
import { nombreEstado } from './estados.js'
import FormularioPropuesta from './FormularioPropuesta.jsx'
import { moneda } from './moneda.js'
import PropuestaLeida from './PropuestaLeida.jsx'

// Lo único que el almacén sabe del cliente: la cuota firmada por el emisor
export function Acreditacion({ acreditacion }) {
  if (acreditacion.cuotaMaxima === null) {
    return <p>La cuota máxima se borró al cerrar la autorización del cliente.</p>
  }
  return (
    <dl className="resumen">
      <div><dt>Cuota máxima</dt><dd className="destacado">{moneda.format(acreditacion.cuotaMaxima)}</dd></div>
      <div><dt>Meses evaluados</dt><dd>{acreditacion.mesesEvaluados}</dd></div>
      <div><dt>Vence</dt><dd>{new Date(acreditacion.venceEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</dd></div>
      <div><dt>Firma del emisor</dt><dd>Comprobada</dd></div>
    </dl>
  )
}

export default function DetalleEvaluacion({ id, alConsultar, alRegistrar }) {
  const [evaluacion, setEvaluacion] = useState(null)
  const [corrigiendo, setCorrigiendo] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    alConsultar(id)
      .then((actual) => vigente && setEvaluacion(actual))
      .catch((fallo) => vigente && setError(fallo.message))
    return () => { vigente = false }
  }, [id, alConsultar])

  async function registrar(valores) {
    setEvaluacion(await alRegistrar(id, valores))
    setCorrigiendo(false)
  }

  const { solicitud, acreditacion, propuesta } = evaluacion ?? {}
  // Sin la cuota ya no se puede proponer: el cliente respondió o se cerró
  const abierta = evaluacion && acreditacion.cuotaMaxima !== null

  return (
    <section className="solicitud" aria-labelledby="titulo-detalle-evaluacion">
      <h2 id="titulo-detalle-evaluacion">{solicitud ? `Evaluación de ${solicitud.numero}` : 'Evaluación'}</h2>
      {error && <p className="solicitud-error" role="alert">{error}</p>}
      {!evaluacion && !error && <p role="status">Cargando…</p>}
      {evaluacion && (
        <>
          <p>Estado: <strong>{nombreEstado(solicitud.estado)}</strong></p>
          <ResumenSolicitud solicitud={solicitud} />
          <Acreditacion acreditacion={acreditacion} />
          {propuesta && !corrigiendo && <PropuestaLeida propuesta={propuesta} />}
          {abierta && propuesta && !corrigiendo && (
            <button type="button" className="boton-secundario" onClick={() => setCorrigiendo(true)}>Corregir propuesta</button>
          )}
          {abierta && (!propuesta || corrigiendo) && <FormularioPropuesta evaluacion={evaluacion} alRegistrar={registrar} />}
        </>
      )}
      <p><a href="/evaluacion">Volver a evaluación</a></p>
    </section>
  )
}
