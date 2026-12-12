import type { ReactNode } from 'react'
import { MASCOTA } from '../data/mascotas'

type MascotBubbleProps = {
  children: ReactNode
  /** Imagen de la mascota (pose). Por defecto, la mascota con lupa. */
  img?: string
  className?: string
}

/** Mascota pequeña con globo de diálogo. */
export default function MascotBubble({ children, img = MASCOTA.lupa, className }: MascotBubbleProps) {
  return (
    <div className={`mascot-bubble ${className ?? ''}`}>
      <img className="mascot-bubble__img" src={img} alt="" aria-hidden="true" />
      <p className="mascot-bubble__text">{children}</p>
    </div>
  )
}
