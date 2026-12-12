import type { ReactNode } from 'react'
import mascotaDefault from '../assets/mascota.png'

type MascotBubbleProps = {
  children: ReactNode
  /** Imagen de la mascota (pose). Por defecto, la mascota original. */
  img?: string
  className?: string
}

/** Mascota pequeña con globo de diálogo. */
export default function MascotBubble({ children, img = mascotaDefault, className }: MascotBubbleProps) {
  return (
    <div className={`mascot-bubble ${className ?? ''}`}>
      <img className="mascot-bubble__img" src={img} alt="" aria-hidden="true" />
      <p className="mascot-bubble__text">{children}</p>
    </div>
  )
}
