import { useRef, useState } from 'react'
import { calcularMontos } from './calculoSolicitud.js'
import { ErrorApi } from './clienteApi.js'
import { moneda } from './moneda.js'
import { validarSolicitud } from './validarSolicitud.js'
import './solicitud.css'

function mostrarMonto(centavos) {
  return centavos === null ? '—' : moneda.format(centavos / 100)
}

function CampoSolicitud({ nombre, etiqueta, ayuda, dolares = false, error, opcional = false, ...atributos }) {
  const descripciones = [ayuda && `ayuda-${nombre}`, error && `error-${nombre}`].filter(Boolean).join(' ')
  const campo = (
    <input
      id={nombre}
      name={nombre}
      required={!opcional}
      aria-invalid={error ? true : undefined}
      aria-describedby={descripciones || undefined}
      {...atributos}
    />
  )

  return (
    <div className="solicitud-campo">
      <label htmlFor={nombre}>{etiqueta}</label>
      {dolares ? <div className="con-signo"><span aria-hidden="true">$</span>{campo}</div> : campo}
      {error && <span id={`error-${nombre}`} className="solicitud-error">{error}</span>}
      {ayuda && <span id={`ayuda-${nombre}`} className="ayuda">{ayuda}</span>}
    </div>
  )
}

export default function SolicitudNueva({ alRegistrar }) {
  const [valores, setValores] = useState({})
  const [visitados, setVisitados] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const envioEnCurso = useRef(false)
  const { monto, cuota } = calcularMontos(valores)
  const errores = validarSolicitud(valores)

  function cambiarCampo(evento) {
    const { name, value } = evento.target
    if (name) setValores((anterior) => ({ ...anterior, [name]: value }))
  }

  function visitarCampo(evento) {
    const { name } = evento.target
    if (name) setVisitados((anterior) => ({ ...anterior, [name]: true }))
  }

  function datosCampo(nombre) {
    return {
      nombre,
      value: valores[nombre] ?? '',
      error: visitados[nombre] ? errores[nombre] : undefined,
      disabled: enviando,
      onChange: cambiarCampo,
      onBlur: visitarCampo,
    }
  }

  async function enviar(evento) {
    evento.preventDefault()
    if (!alRegistrar || envioEnCurso.current) return
    const camposInvalidos = Object.keys(errores)
    if (camposInvalidos.length) {
      setVisitados((anteriores) => ({ ...anteriores, ...Object.fromEntries(camposInvalidos.map((campo) => [campo, true])) }))
      evento.currentTarget.elements.namedItem(camposInvalidos[0])?.focus()
      return
    }

    envioEnCurso.current = true
    setEnviando(true)
    setMensaje('')
    try {
      // Si todo sale bien se abre el detalle con el enlace del cliente
      await alRegistrar(valores)
    } catch (error) {
      setMensaje(error instanceof ErrorApi && error.estado > 0 && error.estado < 500
        ? error.message
        : 'No se pudo confirmar el registro. Revisa tus solicitudes antes de volver a enviarla.')
      envioEnCurso.current = false
      setEnviando(false)
    }
  }

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Nueva solicitud de crédito</h1>
          <p>Todos los campos son obligatorios, menos el correo.</p>
        </div>
      </div>

      <form className="con-resumen" onSubmit={enviar} aria-busy={enviando} noValidate>
        <div>
          <fieldset className="solicitud-grupo">
            <legend>Cliente</legend>
            <CampoSolicitud etiqueta="Cédula" ayuda="10 dígitos. La misma de su cuenta en el banco" inputMode="numeric" maxLength={10} autoComplete="off" {...datosCampo('cedula')} />
            <CampoSolicitud etiqueta="Celular" ayuda="Desde ahí va a autorizar" type="tel" maxLength={15} autoComplete="off" {...datosCampo('celular')} />
            <CampoSolicitud etiqueta="Nombres" maxLength={80} autoComplete="off" {...datosCampo('nombres')} />
            <CampoSolicitud etiqueta="Apellidos" maxLength={80} autoComplete="off" {...datosCampo('apellidos')} />
            <CampoSolicitud etiqueta="Correo (opcional)" type="email" opcional autoComplete="off" {...datosCampo('correo')} />
          </fieldset>

          <fieldset className="solicitud-grupo">
            <legend>Producto y pago</legend>
            <CampoSolicitud etiqueta="Producto" maxLength={150} autoComplete="off" {...datosCampo('producto')} />
            <CampoSolicitud etiqueta="Precio de venta" dolares inputMode="decimal" autoComplete="off" {...datosCampo('precio')} />
            <CampoSolicitud etiqueta="Entrada" ayuda="Lo que paga hoy. Si no da nada, escribe 0" dolares inputMode="decimal" autoComplete="off" {...datosCampo('entrada')} />
            <CampoSolicitud etiqueta="Plazo en meses" inputMode="numeric" autoComplete="off" {...datosCampo('plazo')} />
          </fieldset>

          {mensaje && <p className="aviso-error" role="alert">{mensaje}</p>}
          <div className="solicitud-acciones">
            <a className="boton-secundario" href="/solicitudes">Cancelar</a>
            <button type="submit" disabled={!alRegistrar || enviando}>{enviando ? 'Guardando…' : 'Registrar solicitud'}</button>
          </div>
        </div>

        <aside className="cuentas-compra" aria-labelledby="titulo-cuentas-compra">
          <h2 id="titulo-cuentas-compra">Lo que pide el cliente</h2>
          <dl>
            <div><dt>Monto a financiar</dt><dd><output htmlFor="precio entrada">{mostrarMonto(monto)}</output></dd></div>
            <div className="total"><dt>Cuota mensual</dt><dd><output htmlFor="precio entrada plazo">{mostrarMonto(cuota)}</output></dd></div>
          </dl>
          <p>Es referencial y sin intereses. Se calcula mientras escribes.</p>
        </aside>
      </form>
    </>
  )
}
