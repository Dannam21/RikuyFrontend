/**
 * Reglas en el dispositivo que deciden qué acción proponer según lo que dijo la persona.
 * Solo existen estas 4 acciones y siempre se piden confirmar antes de hacerlas.
 */
import { AMBIENTES, AMBIENTE_POR_ID } from '../data/ambientes'
import type { AmbienteId, Hogar, Progreso } from '../types'
import { elegirMision } from './mision'

export type AccionVoz =
  | { tipo: 'abrir_revision'; ambiente: AmbienteId }
  | { tipo: 'abrir_fiebre' }
  | { tipo: 'ver_alertas' }
  | { tipo: 'marcar_habito'; habito: string; misionId?: string }

export const HABITO_AGUA = 'Tapar y lavar el agua almacenada (cilindros, baldes)'

export function normalizarVoz(t: string) {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

const FIEBRE = /fiebre|sintoma|me siento mal|se siente mal|dolor de cabeza|vomit|sangrado|manchas en la piel|calentura/
const AGUA = /cilindro|bidon|balde|tina|agua guardada|agua almacenada|agua para lavar|tanque de agua bajo/
const TANQUE = /tanque|azotea|techo/
const LLANTA = /llanta|neumatico/
const JARDIN = /florero|maceta|jardin|planta/
const YA_HECHO = /ya lo hice|ya tape|ya lo tape|ya lave|ya lo lave|ya vacie|ya lo vacie|lo hice|listo, ya/
const ZONA = /zona|casos|alerta|riesgo|distrito|barrio/
const HOY = /que reviso hoy|que hago hoy|mision|que me toca|por donde empiezo/

function primeroQueTenga(hogar: Hogar, ids: AmbienteId[]): AmbienteId | null {
  return ids.find((id) => hogar.ambientes.includes(id)) ?? null
}

/** Decide la acción (o ninguna) a partir del texto de la persona. */
export function detectarAccion(texto: string, hogar: Hogar, progreso: Progreso): AccionVoz | null {
  const t = normalizarVoz(texto)
  if (FIEBRE.test(t)) return { tipo: 'abrir_fiebre' }

  if (YA_HECHO.test(t)) return { tipo: 'marcar_habito', habito: HABITO_AGUA, misionId: misionHabitoId(hogar, progreso) }
  if (AGUA.test(t)) return { tipo: 'marcar_habito', habito: HABITO_AGUA, misionId: misionHabitoId(hogar, progreso) }

  if (TANQUE.test(t) && hogar.ambientes.includes('azotea')) return { tipo: 'abrir_revision', ambiente: 'azotea' }
  if (LLANTA.test(t)) {
    const a = primeroQueTenga(hogar, ['cochera', 'patio'])
    if (a) return { tipo: 'abrir_revision', ambiente: a }
  }
  if (JARDIN.test(t) && hogar.ambientes.includes('jardin')) return { tipo: 'abrir_revision', ambiente: 'jardin' }

  if (ZONA.test(t)) return { tipo: 'ver_alertas' }

  if (HOY.test(t)) {
    const m = elegirMision({ hogar, progreso })
    if (m?.tipo === 'habito') return { tipo: 'marcar_habito', habito: m.titulo, misionId: m.id }
    if (m?.ambiente) return { tipo: 'abrir_revision', ambiente: m.ambiente }
  }

  // Si nombra un ambiente de su casa, se propone revisarlo
  const nombrado = AMBIENTES.find(
    (a) => hogar.ambientes.includes(a.id) && new RegExp(`\\b${normalizarVoz(a.nombre)}\\b`).test(t),
  )
  if (nombrado) return { tipo: 'abrir_revision', ambiente: nombrado.id }
  return null
}

/** Si la misión de hoy es un hábito, su id (para marcarla como hecha al confirmar). */
function misionHabitoId(hogar: Hogar, progreso: Progreso): string | undefined {
  const m = elegirMision({ hogar, progreso })
  return m?.tipo === 'habito' ? m.id : undefined
}

/** Pregunta, texto de la tarjeta y botón de confirmación para cada acción. */
export function describirAccion(a: AccionVoz): { pregunta: string; tarjeta: string; boton: string } {
  switch (a.tipo) {
    case 'abrir_fiebre':
      return {
        pregunta: '¿Quieres ver los signos de alarma y dónde acudir?',
        tarjeta: 'Abrir «¿Alguien tiene fiebre?»',
        boton: 'Sí, ver',
      }
    case 'ver_alertas':
      return { pregunta: '¿Quieres ver cómo está el dengue en tu zona?', tarjeta: 'Ver alertas de mi zona', boton: 'Sí, ver' }
    case 'marcar_habito':
      return { pregunta: '¿Quieres marcar este hábito como hecho?', tarjeta: a.habito, boton: 'Sí, marcar' }
    case 'abrir_revision': {
      const nombre = AMBIENTE_POR_ID[a.ambiente].nombre
      return { pregunta: `¿Quieres revisar tu ${nombre.toLowerCase()} ahora?`, tarjeta: `Revisar ${nombre}`, boton: 'Sí, revisar' }
    }
  }
}

/** Respuesta de ejemplo (sin servidor) según las mismas reglas. */
export function respuestaDemo(texto: string, accion: AccionVoz | null): string {
  const t = normalizarVoz(texto)
  if (accion?.tipo === 'abrir_fiebre')
    return 'Si alguien tiene fiebre u otro síntoma, no te automediques. Revisa los signos de alarma y acude al establecimiento de salud más cercano.'
  if (accion?.tipo === 'marcar_habito')
    return 'Tapa bien los cilindros y baldes con agua, y cada semana lávalos escobillando las paredes por dentro.'
  if (accion?.tipo === 'ver_alertas') return 'Puedo mostrarte la situación del dengue en tu distrito.'
  if (accion?.tipo === 'abrir_revision')
    return `Revisa tu ${AMBIENTE_POR_ID[accion.ambiente].nombre.toLowerCase()}: vacía, escobilla y tapa todo recipiente que junte agua.`
  if (/criadero|zancudo|agua|patio|evit/.test(t))
    return 'Elimina los objetos en desuso que junten agua, tapa los recipientes y escobilla cada semana los que guardan agua.'
  return 'Todavía no tengo información oficial sobre eso. Pregúntame cómo evitar criaderos en tu casa.'
}
