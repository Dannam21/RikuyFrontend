/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del endpoint del backend que analiza la foto. Si no está, la app usa el modo demo. */
  readonly VITE_ANALISIS_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
