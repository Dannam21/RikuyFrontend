import { Check } from 'lucide-react'

type StepperProps = {
  total: number
  /** Paso actual, empezando en 0 */
  current: number
  labels?: string[]
}

/** Indicador de pasos: ✓ completados, número en el actual. */
export default function Stepper({ total, current, labels }: StepperProps) {
  return (
    <ol className="stepper" aria-label={`Paso ${current + 1} de ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        return (
          <li key={i} className={`stepper__item stepper__item--${state}`}>
            <span className="stepper__dot" aria-current={state === 'current' ? 'step' : undefined}>
              {state === 'done' ? <Check aria-hidden="true" /> : i + 1}
            </span>
            {labels?.[i] && <span className="stepper__label">{labels[i]}</span>}
          </li>
        )
      })}
    </ol>
  )
}
