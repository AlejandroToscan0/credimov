import { useCallback, useEffect, useRef, useState } from 'react'
import { nombreEstado } from './estados.js'
import Icono from './Icono.jsx'
import LectorQr from './LectorQr.jsx'
import { TablaSolicitudes } from './Solicitudes.jsx'
import './solicitud.css'

export default function Evaluaciones({ alListar, alVerificar }) {
  const [evaluaciones, setEvaluaciones] = useState(null)
  const [errorLista, setErrorLista] = useState('')
  const [contenido, setContenido] = useState('')
  const [camara, setCamara] = useState(false)
  const [verificando, setVerificando] = useState(false)
  const [error, setError] = useState('')
  const verificacionEnCurso = useRef(false)

  useEffect(() => {
    let vigente = true
    alListar?.()
      .then((lista) => vigente && setEvaluaciones(lista))
      .catch((fallo) => vigente && setErrorLista(fallo.message))
    return () => { vigente = false }
  }, [alListar])

  // Si el QR es válido se abre la evaluación
  const verificar = useCallback(async (codigo) => {
    if (verificacionEnCurso.current) return
    setCamara(false)
    setContenido(codigo)
    setError('')
    if (!codigo.trim()) {
      setError('Lee o pega el código del cliente.')
      return
    }
    verificacionEnCurso.current = true
    setVerificando(true)
    try {
      await alVerificar(codigo.trim())
    } catch (fallo) {
      setError(fallo.message)
    } finally {
      verificacionEnCurso.current = false
      setVerificando(false)
    }
  }, [alVerificar])

  function enviar(evento) {
    evento.preventDefault()
    verificar(contenido)
  }

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Evaluación</h1>
          <p>Lee el QR que el cliente tiene en su celular. Cada uno sirve una sola vez.</p>
        </div>
      </div>

      {error && <p id="error-contenido" className="aviso-error" role="alert">{error}</p>}
      <form className="leer-qr" onSubmit={enviar} aria-busy={verificando}>
        <section className="tarjeta" aria-labelledby="titulo-camara">
          <h2 id="titulo-camara">Con la cámara</h2>
          {camara
            ? <LectorQr alLeer={verificar} />
            : <p>Acerca el celular del cliente a la cámara, con el brillo alto.</p>}
          <button type="button" className={camara ? 'boton-secundario' : 'boton'} onClick={() => { setError(''); setCamara(!camara) }} disabled={verificando}>
            <Icono nombre={camara ? 'equis' : 'camara'} />{camara ? 'Cerrar cámara' : 'Usar la cámara'}
          </button>
        </section>
        <section className="tarjeta" aria-labelledby="titulo-codigo">
          <h2 id="titulo-codigo">Con el código</h2>
          <div className="solicitud-campo">
            <label htmlFor="codigo-evaluacion">Código del cliente</label>
            <input
              id="codigo-evaluacion"
              value={contenido}
              onChange={(evento) => setContenido(evento.target.value)}
              autoComplete="off"
              spellCheck="false"
              readOnly={verificando}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'error-contenido' : 'ayuda-contenido'}
            />
            <span id="ayuda-contenido" className="ayuda">Empieza con CREDIMOV|ACRED. El cliente lo copia desde la app</span>
          </div>
          <div className="solicitud-acciones">
            <button type="submit">{verificando ? 'Verificando…' : 'Verificar código'}</button>
          </div>
        </section>
      </form>

      <h2 className="subtitulo">Solicitudes leídas</h2>
      {errorLista && <p className="aviso-error" role="alert">{errorLista}</p>}
      {!errorLista && !evaluaciones && <p role="status">Cargando solicitudes…</p>}
      {evaluaciones?.length === 0 && (
        <div className="vacio"><p>Todavía no hay ninguna. Aparecen aquí cuando lees el QR.</p></div>
      )}
      {evaluaciones?.length > 0 && (
        <TablaSolicitudes
          solicitudes={evaluaciones}
          base="/evaluacion"
          nombrar={(estado) => (estado === 'autorizada' ? 'Falta la propuesta' : nombreEstado(estado))}
        />
      )}
    </>
  )
}
