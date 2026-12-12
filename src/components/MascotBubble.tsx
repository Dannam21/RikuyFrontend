import type { ReactNode } from 'react'
import mascota from '../assets/mascota.png'

/** Mascota pequeña con globo de diálogo. */
export default function MascotBubble({ children }: { children: ReactNode }) {
  return (
    <div className="mascot-bubble">
      <img className="mascot-bubble__img" src={mascota} alt="" aria-hidden="true" />
      <p className="mascot-bubble__text">{children}</p>
    </div>
  )
}
