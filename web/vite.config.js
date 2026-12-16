import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const raiz = fileURLToPath(new URL('.', import.meta.url))
  const { VITE_API_PROXY_TARGET } = loadEnv(mode, raiz)
  const proxy = {
    '/api': {
      target: VITE_API_PROXY_TARGET || 'http://127.0.0.1:3000',
      rewrite: (ruta) => ruta.replace(/^\/api(?=\/|$)/, ''),
    },
  }

  return { plugins: [react()], server: { proxy }, preview: { proxy } }
})
