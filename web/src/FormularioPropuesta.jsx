import { useRef, useState } from 'react'
import ComparacionCuotas from './ComparacionCuotas.jsx'
import { moneda } from './moneda.js'
import { calcularPropuesta, explicarSugerencia, nombreTipo, TIPOS, validarPropuesta } from './propuesta.js'
import './solicitud.css'

const mostrar = (centavos) => (centavos === null ? '—' : moneda.format(centavos / 100))

function Campo({ nombre, etiqueta, ayuda, error, children }) {
  const descripciones = [ayuda && `ayuda-${nombre}`, error && `error-${nombre}`].filter(Boolean).join(' ')

  return (
    <div className="solicitud-campo">
      <label htmlFor={nombre}>{etiqueta}</label>
      {children({
        id: nombre,
        name: nombre,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': descripciones || undefined,
      })}
      {error && <span id={`error-${nombre}`} className="solicitud-error">{error}</span>}
      {ayuda && <span id={`ayuda-${nombre}`} className="ayuda">{ayuda}</span>}
    </div>
  )
}

export default function FormularioPropuesta({ evaluacion, alRegistrar }) {
  const { solicitud, acreditacion, sugerencia, propuesta } = evaluacion
  // Empieza con lo que sugiere el sistema, o con la propuesta que se va a corregir
  const [valores, setValores] = useState({
    tipo: propuesta?.tipo ?? sugerencia.tipo,
    monto: String((propuesta?.tipo === 'parcial' ? propuesta.montoFinanciado : sugerencia.tipo === 'parcial' && sugerencia.monto) || ''),
    plazo: String(propuesta?.plazo ?? solicitud.plazo),
    motivo: propuesta?.motivo ?? '',
  })
  const [errores, setErrores] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const enCurso = useRef(false)
  const { cuota, diferencia } = calcularPropuesta(valores, solicitud)
  const pasaLaMaxima = cuota !== null && cuota > Math.round(acreditacion.cuotaMaxima * 100)
  const esCredito = valores.tipo !== 'no_recomendado'

  function cambiar({ target: { name, value } }) {
    setValores((anteriores) => ({ ...anteriores, [name]: value }))
    setErrores((anteriores) => ({ ...anteriores, [name]: undefined }))
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (enCurso.current) return
    const encontrados = validarPropuesta(valores, solicitud)
    setErrores(encontrados)
    const [primero] = Object.keys(encontrados)
    if (primero) {
      evento.currentTarget.elements.namedItem(primero)?.focus()
      return
    }

    enCurso.current = true
    setEnviando(true)
    setMensaje('')
    try {
      await alRegistrar(valores)
    } catch (fallo) {
      setMensaje(fallo.message)
    } finally {
      enCurso.current = false
      setEnviando(false)
    }
  }

  return (
    <form className="con-resumen" onSubmit={enviar} aria-busy={enviando} noValidate>
      <div>
        <section className="tarjeta" aria-labelledby="titulo-alcanza">
          <h2 id="titulo-alcanza">¿Le alcanza?</h2>
          <ComparacionCuotas maxima={acreditacion.cuotaMaxima} pedida={solicitud.cuotaPedida} propuesta={esCredito && cuota !== null ? cuota / 100 : null} />
          <p className="aviso">
            <strong>Sugerencia: {nombreTipo(sugerencia.tipo).toLowerCase()}.</strong> {explicarSugerencia(sugerencia)} La decisión es tuya.
          </p>
        </section>

        <fieldset className="solicitud-grupo opciones">
          <legend>Tu propuesta</legend>
          {TIPOS.map(({ valor, nombre }) => (
            <label key={valor}>
              <input type="radio" name="tipo" value={valor} checked={valores.tipo === valor} onChange={cambiar} />
              <span>{nombre}{valor === sugerencia.tipo && <small>Es lo que sugiere el sistema</small>}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className="solicitud-grupo">
          <legend>Detalle</legend>
          {valores.tipo === 'parcial' && (
            <Campo nombre="monto" etiqueta="Monto a financiar" error={errores.monto}>
              {(atributos) => (
                <div className="con-signo"><span aria-hidden="true">$</span><input {...atributos} inputMode="decimal" autoComplete="off" value={valores.monto} onChange={cambiar} required /></div>
              )}
            </Campo>
          )}
          {esCredito && (
            <Campo nombre="plazo" etiqueta="Plazo en meses" error={errores.plazo}>
              {(atributos) => <input {...atributos} inputMode="numeric" autoComplete="off" value={valores.plazo} onChange={cambiar} required />}
            </Campo>
          )}
          <Campo nombre="motivo" etiqueta="Motivo" ayuda="Lo leen el asesor y el cliente" error={errores.motivo}>
            {(atributos) => <textarea {...atributos} rows={3} maxLength={300} value={valores.motivo} onChange={cambiar} required />}
          </Campo>
        </fieldset>

        {esCredito && pasaLaMaxima && (
          <p className="aviso aviso-alerta" role="status">
            La cuota pasa la máxima de {moneda.format(acreditacion.cuotaMaxima)}. Explica por qué en el motivo.
          </p>
        )}
        {mensaje && <p className="aviso-error" role="alert">{mensaje}</p>}
        <div className="solicitud-acciones">
          <button type="submit">{enviando ? 'Guardando…' : 'Guardar propuesta'}</button>
        </div>
      </div>

      <aside className="cuentas-compra" aria-labelledby="titulo-propones">
        <h2 id="titulo-propones">Lo que propones</h2>
        <dl>
          <div><dt>Tipo</dt><dd>{nombreTipo(valores.tipo)}</dd></div>
          <div><dt>El cliente paga aparte</dt><dd><output>{mostrar(diferencia)}</output></dd></div>
          {esCredito && <div className="total"><dt>Cuota mensual</dt><dd><output>{mostrar(cuota)}</output></dd></div>}
        </dl>
      </aside>
    </form>
  )
}
