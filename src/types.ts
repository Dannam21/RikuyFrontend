export type NivelRiesgo = 'bajo' | 'medio' | 'alto'

export type Distrito = {
  nombre: string
  provincia: string
  departamento: string
  riesgo: NivelRiesgo
}

export type AmbienteId =
  | 'patio'
  | 'azotea'
  | 'cocina'
  | 'bano'
  | 'lavanderia'
  | 'jardin'
  | 'cochera'
  | 'deposito'

export type Hogar = {
  distrito: Distrito
  personas: number
  hayNinos: boolean
  hayAdultosMayores: boolean
  ambientes: AmbienteId[]
}

export type EstadoAmbiente = 'pendiente' | 'hallazgos' | 'limpio'

export type Progreso = {
  /** Estado de cada ambiente marcado en el hogar */
  estados: Partial<Record<AmbienteId, EstadoAmbiente>>
  /** Hallazgos pendientes por ambiente (para mostrar "2 por corregir") */
  pendientes: Partial<Record<AmbienteId, number>>
  /** Fecha ISO de la última revisión completa */
  ultimaRevision: string | null
  /** Semanas seguidas con la casa revisada */
  racha: number
}
