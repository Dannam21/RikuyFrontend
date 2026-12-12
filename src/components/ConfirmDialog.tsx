import { useEffect, useRef, type ReactNode } from 'react'
import { useAtrasInterno } from '../utils/navegacion'

type ConfirmDialogProps = {
  open: boolean
  titulo: string
  children: ReactNode
  confirmar: string
  cancelar?: string
  /** Botón rojo para acciones que borran datos */
  peligro?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Ventana de confirmación accesible (Esc o tocar fuera para cancelar). */
export default function ConfirmDialog({
  open,
  titulo,
  children,
  confirmar,
  cancelar = 'Cancelar',
  peligro = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelarRef = useRef<HTMLButtonElement>(null)
  // Guardamos la función en una ref para que el efecto no se reinicie en cada render
  const onCancelRef = useRef(onCancel)
  useEffect(() => {
    onCancelRef.current = onCancel
  })

  // Botón atrás del celular: cierra la ventana en vez de salir de la pantalla
  useAtrasInterno(() => {
    onCancelRef.current()
    return true
  }, open)

  useEffect(() => {
    if (!open) return
    const previo = document.activeElement as HTMLElement | null
    cancelarRef.current?.focus() // el foco empieza en la opción segura
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancelRef.current()
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previo?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div className="dialog__backdrop" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="dialog-body">
        <h2 id="dialog-title" className="dialog__title">
          {titulo}
        </h2>
        <div id="dialog-body" className="dialog__body">
          {children}
        </div>
        <div className="dialog__actions">
          <button type="button" className="btn btn--outline" ref={cancelarRef} onClick={onCancel}>
            {cancelar}
          </button>
          <button type="button" className={`btn ${peligro ? 'btn--danger' : 'btn--primary'}`} onClick={onConfirm}>
            {confirmar}
          </button>
        </div>
      </div>
    </div>
  )
}
