/// <reference types="vite/client" />

interface ImportMetaEnv {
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
