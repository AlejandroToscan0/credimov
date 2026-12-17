import { useState } from 'react'
import CodigoQr, { CopiarCodigo } from '../CodigoQr.jsx'
import { moneda } from '../moneda.js'
import { pasoDe, puedeRetirar } from './paso.js'

const CIERRES = {
  venta_credito: 'Tu compra a crédito quedó registrada.',
  pago_habitual: 'Tu compra quedó registrada con pago habitual.',
  desistida: 'La compra no se realizó.',
}

function Mensaje({ titulo, children }) {
  return <section className="tarjeta"><h2>{titulo}</h2>{children}</section>
}

function Autorizar({ texto, capacidad, cuotaPedida, ocupado, alAutorizar }) {
  return (
    <section className="tarjeta">
      <h2>{texto.titulo}</h2>
      {texto.parrafos.map((parrafo) => <p key={parrafo}>{parrafo}</p>)}
      {capacidad?.resultado === 'acreditada' && (
        <p className="aviso">
          Si autorizas, el almacén recibe que puedes pagar hasta <strong>{moneda.format(capacidad.cuotaMaxima)}</strong> al mes. La cuota que pides es de {moneda.format(cuotaPedida)}.
        </p>
      )}
      <div className="solicitud-acciones">
        <button type="button" className="boton-secundario" disabled={ocupado} onClick={() => alAutorizar(false)}>No autorizo</button>
        <button type="button" className="boton" disabled={ocupado} onClick={() => alAutorizar(true)}>{ocupado ? 'Enviando…' : 'Sí, autorizo'}</button>
      </div>
    </section>
  )
}

function MostrarQr({ contenido, venceEn }) {
  return (
    <section className="tarjeta">
      <h2>Muestra este QR en el almacén</h2>
      <div className="enlace-qr">
        <CodigoQr contenido={contenido} descripcion="QR de tu acreditación" />
        <div>
          <p>Lleva tu cuota máxima firmada por el banco. No lleva tu saldo ni tus movimientos.</p>
          <p>Sirve una sola vez. Vence: {new Date(venceEn).toLocaleString('es-EC', { dateStyle: 'long', timeStyle: 'short' })}</p>
          <CopiarCodigo contenido={contenido} etiqueta="Código, por si la cámara falla" />
        </div>
      </div>
    </section>
  )
}

function Decidir({ propuesta, ocupado, alDecidir }) {
  const { tipo, montoFinanciado, plazo, cuota, diferencia, motivo } = propuesta
  return (
    <section className="tarjeta">
      <h2>{tipo === 'completo' ? 'Te proponen el crédito completo' : 'Te proponen un crédito parcial'}</h2>
      <dl className="resumen">
        <div><dt>Te financian</dt><dd>{moneda.format(montoFinanciado)}</dd></div>
        <div><dt>{plazo} cuotas de</dt><dd>{moneda.format(cuota)}</dd></div>
        {diferencia > 0 && <div><dt>Pagas aparte</dt><dd>{moneda.format(diferencia)}</dd></div>}
      </dl>
      <p>Motivo: {motivo}</p>
      <div className="solicitud-acciones">
        <button type="button" className="boton-secundario" disabled={ocupado} onClick={() => alDecidir(false)}>No acepto</button>
        <button type="button" className="boton" disabled={ocupado} onClick={() => alDecidir(true)}>{ocupado ? 'Enviando…' : 'Acepto el crédito'}</button>
      </div>
    </section>
  )
}

function Retirar({ ocupado, alRetirar }) {
  const [preguntando, setPreguntando] = useState(false)
  if (!preguntando) {
    return <p><button type="button" className="boton-secundario" onClick={() => setPreguntando(true)}>Retirar mi autorización</button></p>
  }
  return (
    <section className="tarjeta" role="alert">
      <h2>¿Retirar la autorización?</h2>
      <p>Tu QR deja de servir y esta solicitud sigue sin crédito. No se puede deshacer.</p>
      <div className="solicitud-acciones">
        <button type="button" className="boton-secundario" onClick={() => setPreguntando(false)}>Mantener</button>
        <button type="button" className="boton" disabled={ocupado} onClick={alRetirar}>Retirar autorización</button>
      </div>
    </section>
  )
}

function Contenido({ paso, vista, capacidad, ocupado, alAutorizar, alDecidir }) {
  const { solicitud, texto, autorizacion, contenidoQr, propuesta } = vista
  switch (paso) {
    case 'autorizar':
      return <Autorizar texto={texto} capacidad={capacidad} cuotaPedida={solicitud.cuotaPedida} ocupado={ocupado} alAutorizar={alAutorizar} />
    case 'mostrar_qr':
      return <MostrarQr contenido={contenidoQr} venceEn={autorizacion.venceEn} />
    case 'decidir':
      return <Decidir propuesta={propuesta} ocupado={ocupado} alDecidir={alDecidir} />
    case 'esperar':
      return <Mensaje titulo="El almacén ya leyó tu QR"><p>El responsable de crédito está preparando la propuesta. Aparecerá aquí.</p></Mensaje>
    case 'en_revision':
      return <Mensaje titulo="Tu caso necesita revisión"><p>No es un crédito negado. {solicitud.motivoRevision}. Puedes pagar con las formas habituales.</p></Mensaje>
    case 'aceptada':
      return <Mensaje titulo="Aceptaste el crédito"><p>Acércate al asesor para terminar la compra.</p></Mensaje>
    case 'rechazada':
      return <Mensaje titulo="No aceptaste el crédito"><p>Puedes pagar con las formas habituales.</p></Mensaje>
    case 'no_recomendado':
      return <Mensaje titulo="Esta vez no se recomienda el crédito"><p>Motivo: {propuesta.motivo}</p><p>Puedes pagar en efectivo, con tarjeta o por transferencia.</p></Mensaje>
    case 'sin_autorizacion':
      return <Mensaje titulo="Sin autorización"><p>El almacén no recibió nada de tu cuenta. Puedes pagar con las formas habituales.</p></Mensaje>
    case 'vencida':
      return <Mensaje titulo="Se terminó el tiempo"><p>Pasaron las 24 horas. Pide ayuda al asesor para continuar.</p></Mensaje>
    default:
      return <Mensaje titulo="Solicitud cerrada"><p>{CIERRES[solicitud.estado]}</p><p>Tu autorización ya no está activa y el almacén borró tu cuota máxima.</p></Mensaje>
  }
}

export default function SolicitudBanco({ vista, capacidad, ocupado, alAutorizar, alDecidir, alRetirar, alVolver }) {
  const { solicitud } = vista
  const paso = pasoDe(vista)

  return (
    <>
      <div className="titulo-pagina"><h1 tabIndex={-1}>{solicitud.producto}</h1></div>
      <div aria-live="polite">
        <Contenido paso={paso} vista={vista} capacidad={capacidad} ocupado={ocupado} alAutorizar={alAutorizar} alDecidir={alDecidir} />
      </div>
      <section className="tarjeta" aria-labelledby="titulo-pedido">
        <h2 id="titulo-pedido">Lo que pediste en el almacén</h2>
        <dl className="resumen">
          <div><dt>Solicitud</dt><dd>{solicitud.numero}</dd></div>
          <div><dt>Precio</dt><dd>{moneda.format(solicitud.precio)}</dd></div>
          <div><dt>Entrada</dt><dd>{moneda.format(solicitud.entrada)}</dd></div>
          <div><dt>Quieres financiar</dt><dd>{moneda.format(solicitud.montoFinanciar)} a {solicitud.plazo} meses</dd></div>
          <div><dt>Cuota pedida</dt><dd>{moneda.format(solicitud.cuotaPedida)}</dd></div>
        </dl>
      </section>
      {puedeRetirar(paso) && <Retirar ocupado={ocupado} alRetirar={alRetirar} />}
      <button type="button" className="boton-secundario" onClick={alVolver}>Volver a mi cuenta</button>
    </>
  )
}
