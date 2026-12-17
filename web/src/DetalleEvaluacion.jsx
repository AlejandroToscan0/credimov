import { useEffect, useState } from 'react'
import { ResumenSolicitud } from './DetalleSolicitud.jsx'
import FormularioPropuesta from './FormularioPropuesta.jsx'
import PropuestaLeida from './PropuestaLeida.jsx'
import Recorrido from './Recorrido.jsx'
import './solicitud.css'

// Lo único que el almacén sabe del cliente: la cuota firmada por el emisor
export function Acreditacion({ acreditacion }) {
  if (acreditacion.cuotaMaxima === null) {
    return <p>La cuota máxima se borró al cerrar la autorización del cliente.</p>
  }
  return (
    <dl className="resumen">
      <div><dt>Firma del emisor</dt><dd>Comprobada</dd></div>
      <div><dt>Meses evaluados</dt><dd>{acreditacion.mesesEvaluados}</dd></div>
      <div><dt>Vence</dt><dd>{new Date(acreditacion.venceEn).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' })}</dd></div>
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
    <>
      <div className="titulo-pagina">
        <h1>{solicitud ? `Evaluación de ${solicitud.numero}` : 'Evaluación'}</h1>
      </div>
      {error && <p className="aviso-error" role="alert">{error}</p>}
      {!evaluacion && !error && <p role="status">Cargando la evaluación…</p>}
      {evaluacion && (
        <>
          <Recorrido rol="responsableCredito" solicitud={solicitud} propuesta={propuesta} qrLeido />
          {propuesta && !corrigiendo && <PropuestaLeida propuesta={propuesta} />}
          {abierta && propuesta && !corrigiendo && (
            <p><button type="button" className="boton-secundario" onClick={() => setCorrigiendo(true)}>Corregir propuesta</button></p>
          )}
          {abierta && (!propuesta || corrigiendo) && <FormularioPropuesta evaluacion={evaluacion} alRegistrar={registrar} />}

          <section className="tarjeta" aria-labelledby="titulo-compra">
            <h2 id="titulo-compra">Datos de la compra</h2>
            <ResumenSolicitud solicitud={solicitud} />
          </section>
          <section className="tarjeta" aria-labelledby="titulo-acreditacion">
            <h2 id="titulo-acreditacion">Lo que trajo el QR</h2>
            <Acreditacion acreditacion={acreditacion} />
          </section>
        </>
      )}
      <a className="volver" href="/evaluacion">Volver a evaluación</a>
    </>
  )
}
