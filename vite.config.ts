import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Una clave de Gemini en el navegador queda a la vista de cualquiera: solo se permite en `npm run dev`
  if (command === 'build' && env.VITE_GEMINI_DEV_API_KEY?.trim()) {
    throw new Error(
      'VITE_GEMINI_DEV_API_KEY está llena: bórrala antes de compilar. En producción el backend entrega un token efímero.',
    )
  }
  // Backend de Rikuy (FastAPI). Por defecto, el que corre en local con `python -m app`.
  const backend = env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'

  // En desarrollo, las rutas del backend se reenvían desde el mismo origen del frontend:
  // así no hay problemas de CORS, ni siquiera al probar desde el celular con --host.
  const reenvio = { target: backend, changeOrigin: true }
  const proxy = { '/api': reenvio, '/health': reenvio, '/ready': reenvio }

  return {
    plugins: [react()],
    // Puerto 3000: coincide con los orígenes que el backend permite por CORS
    server: { port: 3000, proxy },
    preview: { port: 3000, proxy },
  }
})
