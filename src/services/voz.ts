/**
 * "Habla con Rikuy": envía la pregunta a POST /api/guidance/ask (norma técnica del Minsa + Gemma)
 * y decide en el dispositivo qué acción proponer. Sin sesión o si el servidor falla, responde
 * con reglas de ejemplo y lo avisa.
 */
import { api } from './api'
import { CONECTADO, usuarioActual } from './firebase'
import { PROHIBIDO } from './mision'
import { detectarAccion, respuestaDemo, type AccionVoz } from '../utils/intencionVoz'
import type { Hogar, Progreso } from '../types'

type FuenteApi = { chunk_id: string; code: string; section: string; pages: number[]; url: string; title: string }
type RespuestaApi = {
  mode: 'generated' | 'extractive' | 'referral' | 'no_coverage'
  answer: string
  ai_generated: boolean
  model_status: string
  sources: FuenteApi[]
  notice: string
}

export type Fuente = { id: string; texto: string; url: string }

export type RespuestaVoz = {
  /** Lo que muestra el globo y lee la voz (corto) */
  texto: string
  /** Texto completo, si se acortó */
  completo: string | null
  /** Etiqueta de origen: IA (Gemma), norma oficial o ejemplo */
  origen: 'ia' | 'norma' | 'demo'
  fuentes: Fuente[]
  aviso: string | null
  accion: AccionVoz | null
  /** Aviso cuando se respondió con reglas de ejemplo */
  avisoDemo: string | null
}

export const MIN_PREGUNTA = 3
export const MAX_PREGUNTA = 500

const SIN_COBERTURA = 'Todavía no tengo información oficial sobre eso. Pregúntame cómo evitar criaderos en tu casa.'
const SEGURA =
  'Si alguien tiene fiebre u otro síntoma, no te automediques. Revisa los signos de alarma y acude al establecimiento de salud más cercano.'
const AVISO_DEMO = 'No pudimos conectar con el servidor; esta respuesta es de ejemplo.'

/** Acorta un texto largo (la norma) a unas frases para el globo y la voz. */
export function resumir(t: string, max = 260): string {
  const limpio = t.replace(/\s*\n+\s*/g, ' ').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim()
  if (limpio.length <= max) return limpio
  const frases = limpio.match(/[^.!?]+[.!?]+/g) ?? [limpio]
  let r = ''
  for (const f of frases) {
    if ((r + f).length > max) break
    r += f
  }
  r = r.trim()
  return r.length >= 60 ? r : limpio.slice(0, max).replace(/\s+\S*$/, '') + '…'
}

/** Quita enlaces y citas [id] del texto que se muestra y se lee. */
function sinEnlaces(t: string) {
  return t
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\[[a-z0-9-]+\]/gi, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ +([.,;:])/g, '$1')
    .trim()
}

function fuente(f: FuenteApi): Fuente {
  const paginas = f.pages?.length ? ` · p. ${f.pages.join(', ')}` : ''
  return { id: f.chunk_id, texto: `${f.code} · ${f.section}${paginas}`, url: f.url }
}

export async function preguntarRikuy(pregunta: string, hogar: Hogar, progreso: Progreso): Promise<RespuestaVoz> {
  const q = pregunta.trim().slice(0, MAX_PREGUNTA)
  let accion = detectarAccion(q, hogar, progreso)

  if (CONECTADO && usuarioActual() && q.length >= MIN_PREGUNTA) {
    try {
      const r = await api<RespuestaApi>('/api/guidance/ask', {
        privada: true,
        metodo: 'POST',
        cuerpo: { question: q },
        ms: 45000,
      })
      let texto = r.mode === 'no_coverage' ? SIN_COBERTURA : sinEnlaces(r.answer)
      if (r.mode === 'referral') accion = { tipo: 'abrir_fiebre' }
      // Seguridad: nunca medicamentos ni dosis
      if (PROHIBIDO.test(texto)) {
        texto = SEGURA
        accion = { tipo: 'abrir_fiebre' }
      }
      const corto = resumir(texto)
      return {
        texto: corto,
        completo: corto !== texto ? texto : null,
        origen: r.ai_generated ? 'ia' : 'norma',
        fuentes: (r.sources ?? []).slice(0, 3).map(fuente),
        aviso: r.notice || null,
        accion,
        avisoDemo: null,
      }
    } catch {
      /* se responde con el ejemplo */
    }
  }

  let texto = respuestaDemo(q, accion)
  if (PROHIBIDO.test(texto)) {
    texto = SEGURA
    accion = { tipo: 'abrir_fiebre' }
  }
  return { texto, completo: null, origen: 'demo', fuentes: [], aviso: null, accion, avisoDemo: AVISO_DEMO }
}

/** Hábitos marcados por voz (en este dispositivo). */
const CLAVE_HABITOS = 'rikuy:habitos'

export function registrarHabito(habito: string) {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_HABITOS) ?? '[]') as { habito: string; fecha: string }[]
    lista.unshift({ habito, fecha: new Date().toISOString() })
    localStorage.setItem(CLAVE_HABITOS, JSON.stringify(lista.slice(0, 50)))
  } catch {
    /* sin almacenamiento */
  }
}
