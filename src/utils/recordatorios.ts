import type { NivelRiesgo } from '../types'

/** Cada cuántos días conviene revisar la casa según el riesgo de la zona. */
export const DIAS_ENTRE_REVISIONES: Record<NivelRiesgo, number> = { alto: 3, medio: 7, bajo: 7 }

/** Texto amigable: "cada 3 días", "una vez por semana". */
export function textoFrecuencia(riesgo: NivelRiesgo) {
  const dias = DIAS_ENTRE_REVISIONES[riesgo]
  return dias === 7 ? 'una vez por semana' : `cada ${dias} días`
}
