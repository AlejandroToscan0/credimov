// Crea el .env a partir de .env.example. Si ya existe, solo agrega lo que falte
// y no cambia los valores que ya tiene.
// Uso, desde la raíz del repositorio: node scripts/preparar-entorno.mjs
import { randomBytes, randomInt } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const raiz = new URL('../', import.meta.url)
const rutaEnv = fileURLToPath(new URL('.env', raiz))
const ejemplo = readFileSync(new URL('.env.example', raiz), 'utf8')
const actual = existsSync(rutaEnv) ? readFileSync(rutaEnv, 'utf8') : ''

// generar_corta es para la clave del administrador, que se escribe a mano
function generar(valor) {
  if (valor === 'generar') return randomBytes(32).toString('hex')
  if (valor === 'generar_corta') return randomBytes(6).toString('hex')
  // Los 6 dígitos del banco ficticio, que se escriben en el celular
  if (valor === 'generar_pin') return String(randomInt(100_000, 1_000_000))
  return valor
}

const claves = new Set([...actual.matchAll(/^([A-Z_]+)=/gm)].map(([, clave]) => clave))
const faltan = [...ejemplo.matchAll(/^([A-Z_]+)=(.*)$/gm)]
  .filter(([, clave]) => !claves.has(clave))
  .map(([, clave, valor]) => `${clave}=${generar(valor)}`)

if (faltan.length === 0) {
  console.log('El .env ya está completo')
} else {
  const separador = actual && !actual.endsWith('\n') ? '\n' : ''
  writeFileSync(rutaEnv, `${actual}${separador}${faltan.join('\n')}\n`, { mode: 0o600 })
  console.log(`Se agregaron al .env: ${faltan.map((linea) => linea.split('=')[0]).join(', ')}`)
}
