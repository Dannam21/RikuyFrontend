import { CalendarClock, DoorOpen, Footprints, Shovel, Sun, Trash2, Trees, Waves } from 'lucide-react'
import type { IconType } from './ambientes'

/** Zonas a revisar después de lluvias fuertes o una inundación. */
export type ZonaInundacion = {
  id: string
  nombre: string
  pista: string
  icon: IconType
}

export const ZONAS_INUNDACION: ZonaInundacion[] = [
  { id: 'patio_charcos', nombre: 'Patio y charcos', pista: 'Charcos, huecos con agua y objetos mojados', icon: Trees },
  { id: 'techo', nombre: 'Techo y azotea', pista: 'Agua empozada, tanques y cilindros destapados', icon: Sun },
  { id: 'desagues', nombre: 'Desagües y canaletas', pista: 'Canaletas, sumideros y desagües tapados', icon: Shovel },
  { id: 'pisos', nombre: 'Pisos de la casa', pista: 'Pisos mojados y agua acumulada en rincones', icon: Footprints },
  { id: 'alrededores', nombre: 'Frente y alrededores', pista: 'Veredas, zanjas y basura que junta agua', icon: DoorOpen },
]

export const ZONA_POR_ID = Object.fromEntries(ZONAS_INUNDACION.map((z) => [z.id, z])) as Record<
  string,
  ZonaInundacion
>

/** Qué hacer después de las lluvias (resumen general). */
export const ACCIONES_GENERALES_INUNDACION: { tipo: string; titulo: string; texto: string; icon: IconType }[] = [
  { tipo: 'drenar', titulo: 'Sacar el agua', texto: 'Retira el agua estancada de pisos, patios y techos.', icon: Waves },
  { tipo: 'destapar', titulo: 'Destapar', texto: 'Limpia canaletas y desagües para que el agua corra.', icon: Shovel },
  { tipo: 'eliminar', titulo: 'Retirar', texto: 'Saca los objetos que quedaron con agua y no necesites.', icon: Trash2 },
  {
    tipo: 'repetir',
    titulo: 'Volver a revisar',
    texto: 'Revisa otra vez en los próximos días: después de llover el agua vuelve a acumularse.',
    icon: CalendarClock,
  },
]
