// RNF-01: la sesión se cierra a los 15 minutos sin actividad
export const MINUTOS_INACTIVIDAD = 15
const EVENTOS = ['pointerdown', 'pointermove', 'keydown', 'scroll']

// Llama a alVencer una sola vez. Un minuto antes llama a alAvisar(true), y a
// alAvisar(false) si la persona sigue. Devuelve la función que deja de vigilar.
export function vigilarInactividad(alVencer, {
  objetivo = window, limiteMs = MINUTOS_INACTIVIDAD * 60_000, avisoMs = 60_000, alAvisar = () => {},
} = {}) {
  let ultima = Date.now()
  let temporizador
  let avisado = false

  function terminar() {
    detener()
    alVencer()
  }

  function revisar() {
    const restante = limiteMs - (Date.now() - ultima)
    if (restante <= 0) return terminar()
    const hayQueAvisar = restante <= avisoMs
    if (hayQueAvisar && !avisado) {
      avisado = true
      alAvisar(true)
    }
    temporizador = setTimeout(revisar, hayQueAvisar ? restante : restante - avisoMs)
  }

  function registrarActividad() {
    // Si la computadora estuvo suspendida, el temporizador se atrasa y el primer
    // movimiento llega antes. En ese caso la sesión ya venció.
    if (Date.now() - ultima >= limiteMs) return terminar()
    ultima = Date.now()
    if (!avisado) return
    avisado = false
    alAvisar(false)
    clearTimeout(temporizador)
    revisar()
  }

  function detener() {
    clearTimeout(temporizador)
    for (const evento of EVENTOS) objetivo.removeEventListener(evento, registrarActividad)
  }

  for (const evento of EVENTOS) objetivo.addEventListener(evento, registrarActividad, { passive: true })
  revisar()
  return detener
}
