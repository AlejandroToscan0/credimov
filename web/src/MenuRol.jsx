import { nombreRol } from './estados.js'

const opcionesPorRol = {
  asesor: [
    { texto: 'Solicitudes', ruta: '/solicitudes' },
    { texto: 'Nueva solicitud', ruta: '/solicitudes/nueva' },
  ],
  responsableCredito: [{ texto: 'Evaluación', ruta: '/evaluacion' }],
  administrador: [{ texto: 'Cuentas', ruta: '/cuentas' }],
}

// A dónde entra cada rol después del ingreso
export const inicioDe = (rol) => opcionesPorRol[rol]?.[0].ruta ?? '/ingreso'

export default function MenuRol({ rol, ruta }) {
  const opciones = opcionesPorRol[rol]
  if (!opciones) return null

  return (
    <nav className="menu-rol" aria-label={`Menú de ${nombreRol(rol)}`}>
      <p>{nombreRol(rol)}</p>
      <ul>
        {opciones.map((opcion) => (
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
