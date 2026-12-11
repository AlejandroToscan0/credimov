const asesor = {
  nombre: 'Asesor comercial',
  opciones: [
    { texto: 'Solicitudes', ruta: '/solicitudes' },
    { texto: 'Nueva solicitud', ruta: '/solicitudes/nueva' },
    { texto: 'Resultado y venta', ruta: '/resultado' },
  ],
}

const responsable = {
  nombre: 'Responsable de crédito',
  opciones: [
    { texto: 'Solicitudes', ruta: '/solicitudes' },
    { texto: 'Evaluación', ruta: '/evaluacion' },
  ],
}

export default function MenuRol({ rol, ruta }) {
  const perfil = rol === 'asesor' ? asesor : rol === 'responsableCredito' ? responsable : null
  if (!perfil) return null

  return (
    <nav className="menu-rol" aria-label={`Menú de ${perfil.nombre}`}>
      <p>{perfil.nombre}</p>
      <ul>
        {perfil.opciones.map((opcion) => (
          <li key={opcion.ruta}>
            <a href={opcion.ruta} aria-current={ruta === opcion.ruta ? 'page' : undefined}>
              {opcion.texto}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
