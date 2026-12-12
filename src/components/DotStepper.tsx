import { Check } from 'lucide-react'

type DotStepperProps = {
  labels: string[]
  /** Paso actual, empezando en 0 */
  current: number
}

/** Pasos con puntos: ✓ completados, punto verde en el actual. */
export default function DotStepper({ labels, current }: DotStepperProps) {
  return (
    <ol className="dots" aria-label={`Paso ${current + 1} de ${labels.length}: ${labels[current]}`}>
      {labels.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        return (
          <li key={label} className={`dots__item dots__item--${state}`} title={label}>
            <span className="dots__dot" aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' && <Check aria-hidden="true" />}
            </span>
            <span className="sr-only">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}
