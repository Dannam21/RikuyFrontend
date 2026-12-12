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
