import type { ComponentType } from 'react'
import { Bath, Car, CookingPot, Flower2, Package, Sun, Trees, WashingMachine } from 'lucide-react'
import type { AmbienteId } from '../types'

export type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>

export const AMBIENTES: { id: AmbienteId; nombre: string; pista: string; icon: IconType }[] = [
  { id: 'patio', nombre: 'Patio', pista: 'Baldes, llantas, macetas', icon: Trees },
  { id: 'azotea', nombre: 'Azotea', pista: 'Tanques, fierros, cilindros', icon: Sun },
  { id: 'cocina', nombre: 'Cocina', pista: 'Bidones, ollas con agua', icon: CookingPot },
  { id: 'bano', nombre: 'Baño', pista: 'Baldes, sumideros', icon: Bath },
  { id: 'lavanderia', nombre: 'Lavandería', pista: 'Tinas, lavaderos', icon: WashingMachine },
  { id: 'jardin', nombre: 'Jardín', pista: 'Floreros, platos de macetas', icon: Flower2 },
  { id: 'cochera', nombre: 'Cochera', pista: 'Llantas, envases', icon: Car },
  { id: 'deposito', nombre: 'Depósito', pista: 'Cachivaches, botellas', icon: Package },
]

export const AMBIENTE_POR_ID = Object.fromEntries(AMBIENTES.map((a) => [a.id, a])) as Record<
  AmbienteId,
  (typeof AMBIENTES)[number]
>
