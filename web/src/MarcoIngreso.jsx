import { useState } from 'react'
import './ingreso.css'

// Lo comparten el ingreso y la activación de cuentas
export default function MarcoIngreso({ titulo, children }) {
  return (
    <div className="ingreso">
      <header className="ingreso-lado">
        <a className="marca" href="/">CrediMov</a>
        <p className="lema">Crédito completo o parcial en la misma visita</p>
        <p>Proyecto académico. Todos los datos son ficticios.</p>
      </header>
      <main className="ingreso-panel" aria-labelledby={titulo}>
        {children}
      </main>
    </div>
  )
}

export function CampoClave({ id, nombre = id, ...atributos }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="clave">
      <input id={id} name={nombre} type={visible ? 'text' : 'password'} {...atributos} />
      <button type="button" onClick={() => setVisible(!visible)} aria-controls={id}>
        {visible ? 'Ocultar' : 'Mostrar'}<span className="solo-lector"> lo que escribes</span>
      </button>
    </div>
  )
}
