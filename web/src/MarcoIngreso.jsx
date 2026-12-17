import { useState } from 'react'
import './ingreso.css'

// Lo comparten el ingreso, la activación de cuentas y el banco
export default function MarcoIngreso({
  titulo,
  marca = 'CrediMov',
  lema = 'Crédito completo o parcial en la misma visita',
  nota = 'Proyecto académico. Todos los datos son ficticios.',
  children,
}) {
  return (
    <div className="ingreso">
      <header className="ingreso-lado">
        <a className="marca" href="/">{marca}</a>
        <p className="lema">{lema}</p>
        <p>{nota}</p>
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
