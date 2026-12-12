/**
 * Voz de Rikuy con speechSynthesis del navegador.
 * - Elige una voz en español (es-PE, es-419, es-US, es-MX y luego cualquier es-*).
 * - Quita emojis antes de leer.
 * - Si no arranca en 2 s o el navegador nunca avisa que terminó, sigue sin voz.
 */

const ORDEN = ['es-pe', 'es-419', 'es-us', 'es-mx']

export const vozDisponible = typeof window !== 'undefined' && 'speechSynthesis' in window

let vozElegida: SpeechSynthesisVoice | null = null

function elegirVoz(): SpeechSynthesisVoice | null {
  if (!vozDisponible) return null
  if (vozElegida) return vozElegida
  const voces = window.speechSynthesis.getVoices()
  const norm = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
  for (const lang of ORDEN) {
    const v = voces.find((x) => norm(x) === lang)
    if (v) return (vozElegida = v)
  }
  vozElegida = voces.find((x) => norm(x).startsWith('es')) ?? null
  return vozElegida
}

if (vozDisponible) {
  // Las voces cargan después en Chrome
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    vozElegida = null
    elegirVoz()
  })
}

/** Quita emojis y símbolos que la voz leería mal. */
export function limpiarParaVoz(texto: string) {
  return texto
    .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

let desbloqueada = false

/** iPhone solo deja hablar después de un toque: se llama en el primer toque con una frase vacía y volumen 0. */
export function desbloquearVoz() {
  if (!vozDisponible || desbloqueada) return
  desbloqueada = true
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    window.speechSynthesis.speak(u)
  } catch {
    /* sin voz */
  }
}

export function callar() {
  if (!vozDisponible) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    /* nada que callar */
  }
}

/**
 * Lee el texto en voz alta. Resuelve cuando termina, cuando no pudo empezar en 2 s,
 * o cuando pasa el tiempo máximo estimado (por si el navegador nunca avisa).
 */
export function hablar(texto: string, alEmpezar?: () => void): Promise<void> {
  const limpio = limpiarParaVoz(texto)
  if (!vozDisponible || !limpio) return Promise.resolve()
  callar()
  return new Promise((resolve) => {
    let terminado = false
    let empezo = false
    const fin = () => {
      if (terminado) return
      terminado = true
      window.clearTimeout(tArranque)
      window.clearTimeout(tMaximo)
      resolve()
    }
    const u = new SpeechSynthesisUtterance(limpio)
    const voz = elegirVoz()
    if (voz) u.voice = voz
    u.lang = voz?.lang ?? 'es-PE'
    u.pitch = 1.15
    u.rate = 1
    u.onstart = () => {
      empezo = true
      alEmpezar?.()
    }
    u.onend = fin
    u.onerror = fin
    // No arrancó en 2 s: seguimos sin voz
    const tArranque = window.setTimeout(() => {
      if (!empezo) {
        callar()
        fin()
      }
    }, 2000)
    // Unas 13 letras por segundo, con margen
    const tMaximo = window.setTimeout(fin, 4000 + limpio.length * 90)
    try {
      window.speechSynthesis.speak(u)
    } catch {
      fin()
    }
  })
}
