// Crea el par de claves del emisor en claves/ (esa carpeta no se sube).
// El emisor usa la privada y el servicio de crédito solo la pública.
// Uso, desde emisor/: npm run claves
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const carpeta = fileURLToPath(new URL('../../claves/', import.meta.url))
const privada = `${carpeta}emisor_privada.pem`

if (existsSync(privada)) {
  // Con otra clave dejarían de servir los QR que ya se emitieron
  console.log('Las claves ya existen, no se cambió nada')
} else {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
  // Solo el dueño puede entrar a la carpeta. El archivo sí se puede leer porque
  // dentro del contenedor lo abre otro usuario (node).
  mkdirSync(carpeta, { recursive: true, mode: 0o700 })
  writeFileSync(privada, privateKey.export({ type: 'pkcs8', format: 'pem' }))
  writeFileSync(`${carpeta}emisor_publica.pem`, publicKey.export({ type: 'spki', format: 'pem' }))
  console.log(`Claves creadas en ${carpeta}`)
}
