import { diaLocal } from './mision'

/** Recuerda los hábitos que la familia marcó como hechos hoy. */
const CLAVE = 'rikuy:mision'

export function misionHechaHoy(id: string, hoy = new Date()) {
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as { dia: string; id: string } | null
    return g?.dia === diaLocal(hoy) && g.id === id
  } catch {
    return false
  }
}

export function marcarMisionHecha(id: string, hoy = new Date()) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ dia: diaLocal(hoy), id }))
  } catch {
    /* sin almacenamiento: solo se olvida al recargar */
  }
}
