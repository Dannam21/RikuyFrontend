import type { AmbienteId, Progreso } from '../types'

/** Lunes de la semana de una fecha (hora local), como "2026-12-07". */
function lunesDe(fecha: Date) {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate())
  const dia = (d.getDay() + 6) % 7 // lunes = 0
  d.setDate(d.getDate() - dia)
  return d
}

function semanasEntre(a: Date, b: Date) {
  return Math.round((lunesDe(b).getTime() - lunesDe(a).getTime()) / (7 * 86_400_000))
}

/**
 * Actualiza la racha: semanas seguidas con al menos una revisión.
 *  - Misma semana que la última revisión → se mantiene (mínimo 1).
 *  - Semana siguiente                    → +1.
 *  - Pasó más de una semana              → vuelve a 1.
 */
function nuevaRacha(p: Progreso, ahora: Date) {
  if (!p.ultimaRevision) return 1
  const diff = semanasEntre(new Date(p.ultimaRevision), ahora)
  if (diff <= 0) return Math.max(1, p.racha)
  if (diff === 1) return p.racha + 1
  return 1
}

/** El ambiente quedó limpio (verificado o sin hallazgos). */
export function marcarLimpio(p: Progreso, ambiente: AmbienteId, ahora = new Date()): Progreso {
  const pendientes = { ...p.pendientes }
  delete pendientes[ambiente]
  return {
    estados: { ...p.estados, [ambiente]: 'limpio' },
    pendientes,
    ultimaRevision: ahora.toISOString(),
    racha: nuevaRacha(p, ahora),
  }
}

/** El ambiente tiene hallazgos sin corregir ("Lo haré después"). */
export function marcarConHallazgos(p: Progreso, ambiente: AmbienteId, cantidad: number, ahora = new Date()): Progreso {
  return {
    estados: { ...p.estados, [ambiente]: 'hallazgos' },
    pendientes: { ...p.pendientes, [ambiente]: cantidad },
    ultimaRevision: ahora.toISOString(),
    racha: nuevaRacha(p, ahora),
  }
}
