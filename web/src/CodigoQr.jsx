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
      <label>
        Si la cámara falla, el cliente puede pegar este código
        <input readOnly value={contenido} onFocus={(evento) => evento.target.select()} />
      </label>
    </div>
  )
}
