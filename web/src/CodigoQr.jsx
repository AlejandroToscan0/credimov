import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function CodigoQr({ contenido, descripcion }) {
  const [imagen, setImagen] = useState('')

  useEffect(() => {
    let vigente = true
    QRCode.toDataURL(contenido, { errorCorrectionLevel: 'M', margin: 2, width: 280 })
      .then((datos) => vigente && setImagen(datos))
      .catch(() => vigente && setImagen(''))
    return () => { vigente = false }
  }, [contenido])

  return (
    <div className="codigo-qr">
      {imagen && <img src={imagen} alt={descripcion} width="280" height="280" />}
    </div>
  )
}

// Para cuando la cámara no sirve
export function CopiarCodigo({ contenido, etiqueta = '¿La cámara falla? El cliente puede pegar este código' }) {
  const [copiado, setCopiado] = useState(false)

  useEffect(() => setCopiado(false), [contenido])

  async function copiar() {
    try {
      await navigator.clipboard.writeText(contenido)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <>
      <label htmlFor="codigo-enlace">{etiqueta}</label>
      <div className="copiar">
        <input id="codigo-enlace" readOnly value={contenido} onFocus={(evento) => evento.target.select()} />
        <button type="button" className="boton-secundario" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
      </div>
      <span className="solo-lector" role="status">{copiado ? 'Código copiado' : ''}</span>
    </>
  )
}
