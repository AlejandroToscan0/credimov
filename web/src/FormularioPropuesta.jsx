import { useRef, useState } from 'react'
import { moneda } from './moneda.js'
import { calcularPropuesta, explicarSugerencia, nombreTipo, TIPOS, validarPropuesta } from './propuesta.js'

const mostrar = (centavos) => (centavos === null ? '—' : moneda.format(centavos / 100))

function Campo({ nombre, etiqueta, error, children }) {
  return (
    <div className="solicitud-campo">
      <label htmlFor={nombre}>{etiqueta}</label>
      {children({
        id: nombre,
        name: nombre,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? `error-${nombre}` : undefined,
      })}
      {error && <span id={`error-${nombre}`} className="solicitud-error">{error}</span>}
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
    <form onSubmit={enviar} aria-busy={enviando} noValidate>
      <p className="aviso">
        <strong>Sugerencia: {nombreTipo(sugerencia.tipo).toLowerCase()}.</strong> {explicarSugerencia(sugerencia)} La decisión es tuya.
      </p>
      <fieldset className="solicitud-grupo opciones">
        <legend>Propuesta</legend>
        {TIPOS.map(({ valor, nombre }) => (
          <label key={valor}>
            <input type="radio" name="tipo" value={valor} checked={valores.tipo === valor} onChange={cambiar} /> {nombre}
          </label>
        ))}
      </fieldset>
      <fieldset className="solicitud-grupo">
        <legend>Detalle</legend>
        {valores.tipo === 'parcial' && (
          <Campo nombre="monto" etiqueta="Monto a financiar (USD)" error={errores.monto}>
            {(atributos) => <input {...atributos} inputMode="decimal" value={valores.monto} onChange={cambiar} required />}
          </Campo>
        )}
        {esCredito && (
          <Campo nombre="plazo" etiqueta="Plazo en meses" error={errores.plazo}>
            {(atributos) => <input {...atributos} inputMode="numeric" value={valores.plazo} onChange={cambiar} required />}
          </Campo>
        )}
        {esCredito && <label>Cuota mensual<output>{mostrar(cuota)}</output></label>}
        <label>El cliente paga aparte<output>{mostrar(diferencia)}</output></label>
      </fieldset>
      {esCredito && pasaLaMaxima && (
        <p className="aviso aviso-alerta" role="status">
          La cuota pasa la máxima de {moneda.format(acreditacion.cuotaMaxima)}. Explica por qué en el motivo.
        </p>
      )}
      <Campo nombre="motivo" etiqueta="Motivo (lo leen el asesor y el cliente)" error={errores.motivo}>
        {(atributos) => <textarea {...atributos} rows={3} maxLength={300} value={valores.motivo} onChange={cambiar} required />}
      </Campo>
      <div className="solicitud-acciones">
        <button type="submit">{enviando ? 'Guardando…' : 'Guardar propuesta'}</button>
      </div>
      {mensaje && <p className="solicitud-error" role="alert">{mensaje}</p>}
    </form>
  )
}
