import Icono from './Icono.jsx'

const ICONOS = { espera: 'reloj', bien: 'bien', alto: 'alto', info: 'info' }

export default function EtiquetaEstado({ tono = 'info', children }) {
  return <span className={`estado estado-${tono}`}><Icono nombre={ICONOS[tono]} />{children}</span>
}
