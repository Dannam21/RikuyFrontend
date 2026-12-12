/// <reference types="vite/client" />

interface ImportMetaEnv {
  // ---------- Backend de Rikuy (FastAPI) ----------
  /** URL pública del backend. En desarrollo se deja vacía y Vite reenvía /api, /health y /ready (proxy). */
  readonly VITE_API_URL?: string
  /** A dónde reenvía el proxy de Vite en desarrollo. Por defecto http://127.0.0.1:8000 */
  readonly VITE_BACKEND_URL?: string

  // ---------- Firebase Authentication (configuración de la app web) ----------
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  /** Emulador de Authentication para pruebas locales, ej. 127.0.0.1:9099 */
  readonly VITE_FIREBASE_AUTH_EMULATOR_HOST?: string

  // ---------- Escaneo en vivo (Gemini Live) ----------
  /** SOLO en `npm run dev`: clave de Gemini para probar sin el backend. La compilación se niega si está llena. */
  readonly VITE_GEMINI_DEV_API_KEY?: string
  /** Modelo de Gemini Live (por defecto gemini-3.8-live). Con token efímero lo decide el backend. */
  readonly VITE_GEMINI_LIVE_MODEL?: string

  /** URL del endpoint del backend que analiza la foto. Si no está, la app usa el modo demo. */
  readonly VITE_ANALISIS_URL?: string
  /** URL del endpoint del backend con la situación del dengue por distrito. Si no está, modo demo. */
  readonly VITE_ALERTAS_URL?: string
  /** URL del endpoint del backend con los datos del panel para promotores. Si no está, modo demo. */
  readonly VITE_PANEL_URL?: string
  /** URL del endpoint del backend que redacta la misión de hoy con Gemma. Si no está, se usa el texto de las reglas. */
  readonly VITE_MISION_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
