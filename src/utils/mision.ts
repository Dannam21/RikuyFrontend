/**
 * "Rikuy te guía": elige UNA misión concreta para hoy.
 *
 * Funciona con reglas (sin IA) para que la decisión sea siempre predecible y segura.
 * Más adelante, Gemma solo redactaría el mensaje a partir de la misión elegida aquí
 * (ver services/mision.ts y docs/CONTRATO_MISION.md).
 *
 * Orden de prioridad:
 *  1. Corregir hallazgos pendientes (el ambiente con más criaderos por eliminar).
 *  2. Revisar un ambiente que falta, empezando por el más riesgoso según la temporada.
 *  3. Si toca revisar de nuevo (según el riesgo de la zona), un repaso del ambiente más riesgoso.
 *  4. Si todo está limpio y al día, un hábito de 1 minuto.
 */
import { AMBIENTE_POR_ID } from '../data/ambientes'
import type { AmbienteId, Hogar, Progreso } from '../types'
import { DIAS_ENTRE_REVISIONES } from './recordatorios'

export type TipoMision = 'corregir' | 'revisar' | 'repaso' | 'habito'

export type Mision = {
  /** Identificador estable (sirve para marcar el hábito como hecho) */
  id: string
  tipo: TipoMision
  ambiente?: AmbienteId
  /** Frase corta: "Hoy revisa la azotea" */
  titulo: string
  /** Por qué importa, en una o dos frases */
  texto: string
  minutos: number
  /** Texto del botón */
  cta: string
  /** Por qué Rikuy eligió esta misión (transparencia del agente) */
  razones: string[]
}

export type ContextoMision = {
  hogar: Hogar
  progreso: Progreso
  /** Cambio de casos en el distrito en %, si se conoce (de las alertas) */
  cambioCasos?: number | null
  hoy?: Date
}

/** Temporada de lluvias en buena parte del Perú: de diciembre a abril. */
export function esTemporadaLluvias(fecha: Date) {
  const m = fecha.getMonth() // 0 = enero
  return m === 11 || m <= 3
}

type InfoAmbiente = {
  /** Con "la/el": "la azotea" */
  conArticulo: string
  /** Riesgo base (1 a 5): qué tan seguido aparece como criadero */
  peso: number
  /** Al aire libre: la lluvia lo llena */
  exterior: boolean
  porQueLluvia: string
  porQueSeco: string
  minutos: number
}

const INFO: Record<AmbienteId, InfoAmbiente> = {
  azotea: {
    conArticulo: 'la azotea',
    peso: 6,
    exterior: true,
    porQueLluvia: 'en temporada de lluvias, los tanques destapados y los fierros con agua son de los criaderos más comunes.',
    porQueSeco: 'los tanques mal tapados son de los criaderos más comunes, incluso cuando no llueve.',
    minutos: 3,
  },
  patio: {
    conArticulo: 'el patio',
    peso: 5,
    exterior: true,
    porQueLluvia: 'con cada lluvia, los baldes, llantas y macetas al aire libre se llenan de agua.',
    porQueSeco: 'los baldes y macetas olvidados juntan agua de riego o de limpieza.',
    minutos: 3,
  },
  cochera: {
    conArticulo: 'la cochera',
    peso: 4,
    exterior: true,
    porQueLluvia: 'las llantas viejas guardan agua de lluvia por semanas y al zancudo le encantan.',
    porQueSeco: 'las llantas y envases guardados acumulan agua en lugares que casi no miras.',
    minutos: 2,
  },
  jardin: {
    conArticulo: 'el jardín',
    peso: 3,
    exterior: true,
    porQueLluvia: 'los platos de las macetas y los floreros se llenan con la lluvia sin que lo notes.',
    porQueSeco: 'los platos de las macetas y los floreros acumulan agua de riego.',
    minutos: 2,
  },
  lavanderia: {
    conArticulo: 'la lavandería',
    peso: 4,
    exterior: false,
    porQueLluvia: 'las tinas y bidones con agua guardada tienen que estar tapados y lavarse cada semana.',
    porQueSeco: 'cuando no llueve se guarda más agua en casa, y las tinas destapadas crían zancudos.',
    minutos: 2,
  },
  deposito: {
    conArticulo: 'el depósito',
    peso: 3,
    exterior: false,
    porQueLluvia: 'las botellas y cachivaches guardados juntan agua en rincones que casi nunca miras.',
    porQueSeco: 'las botellas y cachivaches guardados juntan agua en rincones que casi nunca miras.',
    minutos: 3,
  },
  bano: {
    conArticulo: 'el baño',
    peso: 3,
    exterior: false,
    porQueLluvia: 'los baldes con agua guardada y los sumideros que no se usan pueden tener larvas.',
    porQueSeco: 'cuando hay cortes de agua se guardan baldes, y destapados pueden tener larvas.',
    minutos: 2,
  },
  cocina: {
    conArticulo: 'la cocina',
    peso: 2,
    exterior: false,
    porQueLluvia: 'los bidones y ollas con agua guardada tienen que estar bien tapados.',
    porQueSeco: 'los bidones con agua guardada tienen que estar bien tapados y lavarse seguido.',
    minutos: 2,
  },
}

/** Hábitos de 1 minuto para cuando la casa ya está limpia. */
const HABITOS: { id: string; ambientes: AmbienteId[]; titulo: string; texto: string }[] = [
  {
    id: 'tanque',
    ambientes: ['azotea'],
    titulo: 'Mira que el tanque siga bien tapado',
    texto: 'Una tapa movida por el viento basta para que el zancudo ponga sus huevos.',
  },
  {
    id: 'floreros',
    ambientes: ['jardin', 'patio'],
    titulo: 'Cambia el agua de floreros y bebederos',
    texto: 'El agua quieta por más de una semana basta para criar larvas.',
  },
  {
    id: 'baldes',
    ambientes: ['patio', 'lavanderia', 'cochera'],
    titulo: 'Voltea los baldes y tinas que no uses',
    texto: 'Boca abajo no juntan agua: es lo más simple que puedes hacer hoy.',
  },
  {
    id: 'bidones',
    ambientes: ['cocina', 'lavanderia', 'bano'],
    titulo: 'Escobilla por dentro un bidón de agua',
    texto: 'Los huevos del zancudo se pegan a las paredes y resisten meses, aunque se sequen.',
  },
]

const MESES_LLUVIA = 'dic–abr'

/** Fecha local en formato AAAA-MM-DD (para comparar días). */
export function diaLocal(fecha: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${fecha.getFullYear()}-${p(fecha.getMonth() + 1)}-${p(fecha.getDate())}`
}

function diasDesde(iso: string, hoy: Date) {
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  const d = soloFecha ? new Date(+soloFecha[1], +soloFecha[2] - 1, +soloFecha[3]) : new Date(iso)
  const a = new Date(d)
  a.setHours(0, 0, 0, 0)
  const b = new Date(hoy)
  b.setHours(0, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

/** Puntaje de riesgo de un ambiente hoy. Mayor = revisar primero. */
export function puntaje(id: AmbienteId, lluvias: boolean) {
  const info = INFO[id]
  return info.peso + (lluvias && info.exterior ? 2 : 0) + (!lluvias && !info.exterior ? 1 : 0)
}

function masRiesgoso(ids: AmbienteId[], lluvias: boolean) {
  // Desempata por el orden del hogar, para que la misión no "salte" entre días iguales
  return [...ids].sort((a, b) => puntaje(b, lluvias) - puntaje(a, lluvias))[0]
}

function capitalizar(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function elegirMision({ hogar, progreso, cambioCasos = null, hoy = new Date() }: ContextoMision): Mision | null {
  const ambientes = hogar.ambientes
  if (ambientes.length === 0) return null

  const lluvias = esTemporadaLluvias(hoy)
  const riesgo = hogar.distrito.riesgo
  const cada = DIAS_ENTRE_REVISIONES[riesgo]
  const estado = (id: AmbienteId) => progreso.estados[id] ?? 'pendiente'

  // Razones comunes (el "por qué" que muestra la app)
  const razonesBase: string[] = []
  if (lluvias) razonesBase.push(`Es temporada de lluvias (${MESES_LLUVIA}): lo que está al aire libre se llena de agua.`)
  else razonesBase.push('No es temporada de lluvias: el riesgo está en el agua que se guarda en casa.')
  if (riesgo === 'alto') razonesBase.push(`El riesgo en ${hogar.distrito.nombre} es alto: conviene revisar cada ${cada} días.`)
  if (cambioCasos !== null && cambioCasos >= 10)
    razonesBase.push(`Los casos en tu distrito subieron ${Math.round(cambioCasos)} % en los últimos días.`)
  if (hogar.hayNinos || hogar.hayAdultosMayores)
    razonesBase.push(
      `En casa hay ${hogar.hayNinos && hogar.hayAdultosMayores ? 'niños y adultos mayores' : hogar.hayNinos ? 'niños' : 'adultos mayores'}: vale la pena no dejar pasar la revisión.`,
    )

  const porque = (id: AmbienteId) => (lluvias ? INFO[id].porQueLluvia : INFO[id].porQueSeco)

  // 1) Hallazgos por corregir
  const conHallazgos = ambientes.filter((id) => estado(id) === 'hallazgos')
  if (conHallazgos.length > 0) {
    const id = [...conHallazgos].sort(
      (a, b) => (progreso.pendientes[b] ?? 0) - (progreso.pendientes[a] ?? 0) || puntaje(b, lluvias) - puntaje(a, lluvias),
    )[0]
    const n = progreso.pendientes[id] ?? 0
    const cuantos = n > 0 ? `${n} ${n === 1 ? 'criadero' : 'criaderos'}` : 'lo que encontraste'
    return {
      id: `corregir-${id}`,
      tipo: 'corregir',
      ambiente: id,
      titulo: `Hoy corrige ${INFO[id].conArticulo}`,
      texto: `Quedan ${cuantos} por eliminar. En una semana las larvas pueden volverse zancudos, así que mejor hoy. Te toma ${INFO[id].minutos} minutos.`,
      minutos: INFO[id].minutos,
      cta: `Corregir ${AMBIENTE_POR_ID[id].nombre.toLowerCase()}`,
      razones: [
        n > 0
          ? `En ${INFO[id].conArticulo} quedaron ${cuantos} sin corregir${conHallazgos.length > 1 ? ', más que en los otros ambientes' : ''}.`
          : `En ${INFO[id].conArticulo} quedaron hallazgos sin corregir.`,
        'Corregir lo que ya encontraste protege más que revisar un ambiente nuevo.',
        ...razonesBase,
      ],
    }
  }

  // 2) Ambientes que faltan revisar
  const faltan = ambientes.filter((id) => estado(id) === 'pendiente')
  if (faltan.length > 0) {
    const id = masRiesgoso(faltan, lluvias)
    const primera = progreso.ultimaRevision === null
    return {
      id: `revisar-${id}`,
      tipo: 'revisar',
      ambiente: id,
      titulo: `Hoy revisa ${INFO[id].conArticulo}`,
      texto: `${capitalizar(porque(id))} Te toma ${INFO[id].minutos} minutos.`,
      minutos: INFO[id].minutos,
      cta: `Revisar ${AMBIENTE_POR_ID[id].nombre.toLowerCase()}`,
      razones: [
        primera
          ? `Es tu primera revisión: empieza por ${INFO[id].conArticulo}, el ambiente con más riesgo de tu casa.`
          : `Te ${faltan.length === 1 ? 'falta 1 ambiente' : `faltan ${faltan.length} ambientes`} y ${INFO[id].conArticulo} es el de más riesgo.`,
        ...razonesBase,
      ],
    }
  }

  // 3) Todo limpio, pero ya toca revisar de nuevo
  const dias = progreso.ultimaRevision ? diasDesde(progreso.ultimaRevision, hoy) : cada
  if (dias >= cada) {
    const id = masRiesgoso(ambientes, lluvias)
    return {
      id: `repaso-${id}`,
      tipo: 'repaso',
      ambiente: id,
      titulo: `Hoy dale un repaso ${INFO[id].conArticulo.replace(/^el /, 'al ').replace(/^la /, 'a la ')}`,
      texto: `Pasaron ${dias} días desde tu última revisión. ${capitalizar(porque(id))} Te toma ${INFO[id].minutos} minutos.`,
      minutos: INFO[id].minutos,
      cta: `Revisar ${AMBIENTE_POR_ID[id].nombre.toLowerCase()}`,
      razones: [
        `Tu casa estaba limpia, pero ya pasaron ${dias} días y en tu zona toca revisar cada ${cada}.`,
        `Empieza por ${INFO[id].conArticulo}, el ambiente con más riesgo de tu casa.`,
        ...razonesBase,
      ],
    }
  }

  // 4) Todo al día: un hábito de 1 minuto (rota según el día)
  const posibles = HABITOS.filter((h) => h.ambientes.some((a) => ambientes.includes(a)))
  const lista = posibles.length ? posibles : HABITOS.filter((h) => h.id === 'bidones')
  const diaDelAnio = Math.floor((hoy.getTime() - new Date(hoy.getFullYear(), 0, 0).getTime()) / 86_400_000)
  const h = lista[diaDelAnio % lista.length]
  const faltanDias = cada - dias
  return {
    id: `habito-${h.id}`,
    tipo: 'habito',
    titulo: h.titulo,
    texto: `${h.texto} Te toma 1 minuto.`,
    minutos: 1,
    cta: 'Ya lo hice',
    razones: [
      `Todos tus ambientes están limpios. Tu próxima revisión es en ${faltanDias} ${faltanDias === 1 ? 'día' : 'días'}.`,
      'Mientras tanto, un hábito pequeño mantiene la casa libre de criaderos.',
      ...razonesBase,
    ],
  }
}
