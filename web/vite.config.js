import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

// La web siempre llama a /api. Aquí se decide qué servicio responde.
export default defineConfig(({ mode }) => {
  const raiz = fileURLToPath(new URL('.', import.meta.url))
  const entorno = loadEnv(mode, raiz)
  const servicio = (target) => ({ target, rewrite: (ruta) => ruta.replace(/^\/api(?=\/|$)/, '') })
  const identidad = servicio(entorno.VITE_IDENTIDAD_URL || 'http://127.0.0.1:3001')
  const proxy = {
    '/api/auth': identidad,
    '/api/cuentas': identidad,
    // El portal del banco ficticio lo atiende el emisor
    '/api/banco': servicio(entorno.VITE_EMISOR_URL || 'http://127.0.0.1:3003'),
    '/api': servicio(entorno.VITE_CREDITO_URL || 'http://127.0.0.1:3002'),
  }

  return { plugins: [react()], server: { proxy }, preview: { proxy } }
})
