/**
 * Redacción de la misión de hoy (lado del frontend).
 *
 * Las REGLAS (utils/mision.ts) siempre deciden QUÉ hacer: ambiente, tipo y botón.
 * El backend con Gemma solo puede REDACTAR el mensaje de forma más cercana.
 * El formato acordado está en docs/CONTRATO_MISION.md.
 *
 *  - Si VITE_MISION_URL está definida → POST al backend, que devuelve el texto redactado.
 *  - Si no                           → se usa el texto de las reglas (modo demo).
 *  - Si el backend falla o responde algo raro → también se usa el texto de las reglas.
 */
import type { Hogar } from '../types'
import type { Mision } from '../utils/mision'

const env = (import.meta.env ?? {}) as ImportMetaEnv
const MISION_URL = env.VITE_MISION_URL as string | undefined

export const MODO_MISION: 'backend' | 'reglas' = MISION_URL ? 'backend' : 'reglas'

export type MensajeMision = { texto: string; redactadoPor: 'reglas' | 'gemma' }

// La app nunca recomienda medicamentos: si el texto los menciona, se descarta
export const PROHIBIDO = /medicament|pastilla|paracetamol|ibuprofeno|aspirina|antibi[oó]tic|dosis|jarabe/i

/** Acepta el texto del modelo solo si es corto, en texto plano y sin medicamentos. */
export function validarTexto(data: unknown): string | null {
  const t = (data as { texto?: unknown } | null)?.texto
  if (typeof t !== 'string') return null
  const limpio = t.replace(/\s+/g, ' ').trim()
  if (limpio.length < 20 || limpio.length > 260) return null
  if (PROHIBIDO.test(limpio) || /[<>{}]|https?:/i.test(limpio)) return null
  return limpio
}

export async function redactarMision(mision: Mision, hogar: Hogar, signal?: AbortSignal): Promise<MensajeMision> {
  const deReglas: MensajeMision = { texto: mision.texto, redactadoPor: 'reglas' }
  if (MODO_MISION === 'reglas') return deReglas
  try {
    const res = await fetch(MISION_URL!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        idioma: 'es-PE',
        mision: {
          tipo: mision.tipo,
          ambiente: mision.ambiente ?? null,
          titulo: mision.titulo,
          textoBase: mision.texto,
          minutos: mision.minutos,
          razones: mision.razones,
        },
        hogar: {
          distrito: hogar.distrito.nombre,
          riesgo: hogar.distrito.riesgo,
          personas: hogar.personas,
          hayNinos: hogar.hayNinos,
          hayAdultosMayores: hogar.hayAdultosMayores,
        },
      }),
    })
    if (!res.ok) return deReglas
    const texto = validarTexto(await res.json())
    return texto ? { texto, redactadoPor: 'gemma' } : deReglas
  } catch {
    return deReglas
  }
}
