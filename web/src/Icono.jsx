// Siempre acompañan a un texto, por eso se esconden del lector de pantalla
const trazos = {
  reloj: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  bien: 'M8.5 12.5l2.5 2.5 5-6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  alto: 'M8 12h8M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  info: 'M12 11v5M12 8v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  mas: 'M12 5v14M5 12h14',
  camara: 'M4 8h3l2-3h6l2 3h3v11H4zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  visto: 'M5 12.5l4.5 4.5L19 7.5',
  equis: 'M7 7l10 10M17 7L7 17',
}

export default function Icono({ nombre }) {
  return (
    <svg className="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={trazos[nombre]} />
    </svg>
  )
}
