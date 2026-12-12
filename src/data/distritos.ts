import type { Distrito } from '../types'

/**
 * ⚠️ DATOS DE EJEMPLO PARA EL PROTOTIPO.
 *
 * Los niveles de riesgo de esta lista NO son reales. Antes de la demo,
 * reemplácenlos con los datos de dengue por distrito del CDC-Minsa
 * (datos abiertos / sala situacional) y cambien FUENTE_RIESGO.
 *
 * Idea para calcular el nivel: incidencia acumulada de casos por cada
 * 100 mil habitantes en las últimas semanas, cortada en tres rangos.
 */
export const FUENTE_RIESGO = 'Datos de ejemplo (reemplazar con datos del CDC-Minsa)'

export const DISTRITOS: Distrito[] = [
  // Piura
  { nombre: 'Piura', provincia: 'Piura', departamento: 'Piura', riesgo: 'alto' },
  { nombre: 'Castilla', provincia: 'Piura', departamento: 'Piura', riesgo: 'alto' },
  { nombre: 'Veintiséis de Octubre', provincia: 'Piura', departamento: 'Piura', riesgo: 'alto' },
  { nombre: 'Catacaos', provincia: 'Piura', departamento: 'Piura', riesgo: 'medio' },
  { nombre: 'Sullana', provincia: 'Sullana', departamento: 'Piura', riesgo: 'alto' },
  { nombre: 'Paita', provincia: 'Paita', departamento: 'Piura', riesgo: 'medio' },
  // Tumbes
  { nombre: 'Tumbes', provincia: 'Tumbes', departamento: 'Tumbes', riesgo: 'medio' },
  // Lambayeque
  { nombre: 'Chiclayo', provincia: 'Chiclayo', departamento: 'Lambayeque', riesgo: 'alto' },
  { nombre: 'José Leonardo Ortiz', provincia: 'Chiclayo', departamento: 'Lambayeque', riesgo: 'alto' },
  { nombre: 'La Victoria', provincia: 'Chiclayo', departamento: 'Lambayeque', riesgo: 'medio' },
  { nombre: 'Lambayeque', provincia: 'Lambayeque', departamento: 'Lambayeque', riesgo: 'medio' },
  // La Libertad
  { nombre: 'Trujillo', provincia: 'Trujillo', departamento: 'La Libertad', riesgo: 'medio' },
  { nombre: 'La Esperanza', provincia: 'Trujillo', departamento: 'La Libertad', riesgo: 'alto' },
  { nombre: 'El Porvenir', provincia: 'Trujillo', departamento: 'La Libertad', riesgo: 'medio' },
  // San Martín
  { nombre: 'Tarapoto', provincia: 'San Martín', departamento: 'San Martín', riesgo: 'medio' },
  { nombre: 'Moyobamba', provincia: 'Moyobamba', departamento: 'San Martín', riesgo: 'bajo' },
  // Loreto y Ucayali
  { nombre: 'Iquitos', provincia: 'Maynas', departamento: 'Loreto', riesgo: 'medio' },
  { nombre: 'Callería', provincia: 'Coronel Portillo', departamento: 'Ucayali', riesgo: 'medio' },
  // Lima y Callao
  { nombre: 'San Juan de Lurigancho', provincia: 'Lima', departamento: 'Lima', riesgo: 'bajo' },
  { nombre: 'Comas', provincia: 'Lima', departamento: 'Lima', riesgo: 'medio' },
  { nombre: 'Puente Piedra', provincia: 'Lima', departamento: 'Lima', riesgo: 'medio' },
  { nombre: 'Carabayllo', provincia: 'Lima', departamento: 'Lima', riesgo: 'medio' },
  { nombre: 'Ate', provincia: 'Lima', departamento: 'Lima', riesgo: 'bajo' },
  { nombre: 'San Martín de Porres', provincia: 'Lima', departamento: 'Lima', riesgo: 'bajo' },
  { nombre: 'Lurigancho', provincia: 'Lima', departamento: 'Lima', riesgo: 'bajo' },
  { nombre: 'Ventanilla', provincia: 'Callao', departamento: 'Callao', riesgo: 'bajo' },
]

/** Quita tildes y pasa a minúsculas para buscar sin importar acentos. */
export function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}
