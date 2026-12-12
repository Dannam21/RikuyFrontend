import { Brush, CookingPot, FlipVertical2, Shovel, Trash2, Umbrella, Waves } from 'lucide-react'
import type { IconType } from './ambientes'
import type { Hallazgo } from '../services/analisis'

/**
 * Acciones para eliminar criaderos, basadas en los mensajes de prevención del Minsa
 * (tapar, lavar y escobillar, voltear y eliminar). Revisar el texto con material oficial.
 */
export type TipoAccion = 'tapar' | 'lavar' | 'voltear' | 'eliminar' | 'guardar' | 'drenar' | 'destapar'

export const ACCIONES_GENERALES: { tipo: TipoAccion; titulo: string; texto: string; icon: IconType }[] = [
  { tipo: 'tapar', titulo: 'Tapar', texto: 'Cubre bien los recipientes donde guardas agua.', icon: CookingPot },
  { tipo: 'lavar', titulo: 'Lavar', texto: 'Lava y escobilla las paredes de los recipientes cada semana.', icon: Brush },
  { tipo: 'voltear', titulo: 'Voltear', texto: 'Pon boca abajo los recipientes que no uses.', icon: FlipVertical2 },
  { tipo: 'eliminar', titulo: 'Eliminar', texto: 'Desecha los objetos que acumulen agua y no necesites.', icon: Trash2 },
]

export const ICONO_ACCION: Record<TipoAccion, IconType> = {
  tapar: CookingPot,
  lavar: Brush,
  voltear: FlipVertical2,
  eliminar: Trash2,
  guardar: Umbrella,
  drenar: Waves,
  destapar: Shovel,
}

export type Tarea = {
  id: string
  hallazgoId: string
  /** Número del hallazgo en la foto (1, 2, 3…) */
  numero: number
  objeto: string
  estado: Hallazgo['estado']
  tipo: TipoAccion
  /** Verbo principal, ej. "Vacía, lava y tapa" */
  titulo: string
  /** Explicación corta */
  detalle: string
}

const contiene = (texto: string, palabras: string[]) => {
  const t = texto.toLowerCase()
  return palabras.some((p) => t.includes(p))
}

export type ModoInspeccion = 'casa' | 'inundacion'

/** Reglas extra para agua de lluvia o inundación (charcos, canaletas, techos). */
function tareaInundacion(h: Hallazgo, base: Omit<Tarea, 'tipo' | 'titulo' | 'detalle'>): Tarea | null {
  const obj = h.objeto
  if (contiene(obj, ['canaleta', 'desagüe', 'desague', 'sumidero', 'alcantarilla', 'zanja'])) {
    return {
      ...base,
      tipo: 'destapar',
      titulo: 'Destápalo y límpialo',
      detalle: 'Saca hojas, tierra y basura para que el agua corra y no se quede empozada.',
    }
  }
  if (contiene(obj, ['charco', 'estancada', 'empozad', 'piso', 'techo', 'azotea', 'hueco', 'inund'])) {
    return {
      ...base,
      tipo: 'drenar',
      titulo: 'Saca el agua estancada',
      detalle: 'Barre o retira el agua. Si se forma en un hueco, rellénalo con tierra para que no vuelva a juntarse.',
    }
  }
  return null
}

/** Arma la tarea recomendada para un hallazgo según el tipo de objeto y su estado. */
function tareaPara(h: Hallazgo, numero: number, modo: ModoInspeccion): Tarea {
  const base = { id: `t-${h.id}`, hallazgoId: h.id, numero, objeto: h.objeto, estado: h.estado }
  const obj = h.objeto

  if (modo === 'inundacion') {
    const t = tareaInundacion(h, base)
    if (t) return t
  }

  if (contiene(obj, ['llanta', 'neumático', 'neumatico'])) {
    return {
      ...base,
      tipo: 'guardar',
      titulo: 'Vacíala y guárdala bajo techo',
      detalle: 'Si no la usas, elimínala o hazle agujeros para que no junte agua.',
    }
  }
  if (contiene(obj, ['botella', 'lata', 'envase', 'cachivache', 'basura', 'chatarra'])) {
    return {
      ...base,
      tipo: 'eliminar',
      titulo: 'Elimínalo',
      detalle: 'Bótalo en una bolsa cerrada. Si lo vas a guardar, ponlo boca abajo y bajo techo.',
    }
  }
  if (contiene(obj, ['florero', 'maceta', 'plato'])) {
    return {
      ...base,
      tipo: 'lavar',
      titulo: h.estado === 'con_agua' ? 'Cambia el agua y lávalo' : 'Evita que junte agua',
      detalle: 'Escobilla las paredes y no dejes agua acumulada en el plato de la maceta.',
    }
  }

  // Recipientes para guardar agua: baldes, tinas, tanques, cilindros, bidones…
  if (h.estado === 'con_agua') {
    return {
      ...base,
      tipo: 'tapar',
      titulo: 'Vacía, escobilla y tapa',
      detalle: 'Si necesitas el agua, escobilla las paredes y tápalo bien. Si no, vacíalo y voltéalo.',
    }
  }
  if (h.estado === 'destapado') {
    return {
      ...base,
      tipo: 'voltear',
      titulo: 'Tápalo o voltéalo',
      detalle: 'Si no lo usas, ponlo boca abajo o guárdalo bajo techo.',
    }
  }
  return {
    ...base,
    tipo: 'tapar',
    titulo: 'Revísalo de cerca',
    detalle: 'Si tiene agua, vacíalo, escobíllalo y tápalo. Si está vacío, voltéalo.',
  }
}

/** Plan ordenado: primero lo que tiene agua, luego lo destapado y al final lo incierto. */
export function armarPlan(hallazgos: Hallazgo[], modo: ModoInspeccion = 'casa'): Tarea[] {
  const orden: Record<Hallazgo['estado'], number> = { con_agua: 0, destapado: 1, incierto: 2 }
  return hallazgos
    .map((h, i) => tareaPara(h, i + 1, modo))
    .sort((a, b) => orden[a.estado] - orden[b.estado])
}
