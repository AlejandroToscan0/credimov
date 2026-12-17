import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

const CADA_MS = 200

// Usa la cámara de la computadora o de la tablet del almacén
export default function LectorQr({ alLeer }) {
  const video = useRef(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let camara
    let temporizador
    let vigente = true
    const lienzo = document.createElement('canvas')
    const pincel = lienzo.getContext('2d', { willReadFrequently: true })

    function buscar() {
      if (!vigente) return
      const { videoWidth: ancho, videoHeight: alto } = video.current ?? {}
      if (ancho) {
        lienzo.width = ancho
        lienzo.height = alto
        pincel.drawImage(video.current, 0, 0)
        const leido = jsQR(pincel.getImageData(0, 0, ancho, alto).data, ancho, alto)
        if (leido?.data) return alLeer(leido.data)
      }
      temporizador = setTimeout(buscar, CADA_MS)
    }

    async function abrir() {
      try {
        camara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!vigente) return apagar()
        video.current.srcObject = camara
        await video.current.play()
        buscar()
      } catch {
        apagar()
        if (vigente) setError('No se pudo abrir la cámara. Revisa el permiso del navegador o pega el código.')
      }
    }

    function apagar() {
      camara?.getTracks().forEach((pista) => pista.stop())
    }

    abrir()
    return () => {
      vigente = false
      clearTimeout(temporizador)
      apagar()
    }
  }, [alLeer])

  if (error) return <p className="aviso-error" role="alert">{error}</p>
  return (
    <div className="lector">
      <video ref={video} muted playsInline aria-label="Cámara para leer el QR del cliente" />
    </div>
  )
}
