import { useState, type InputHTMLAttributes, type ComponentType } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  icon: IconType
  invalid?: boolean
}

/** Campo de texto con ícono a la izquierda. */
export function Field({ label, icon: Icon, invalid, ...input }: FieldProps) {
  return (
    <label className={`field ${invalid ? 'field--invalid' : ''}`}>
      <span className="sr-only">{label}</span>
      <Icon className="field__icon" aria-hidden="true" />
      <input placeholder={label} aria-invalid={invalid || undefined} {...input} />
    </label>
  )
}

/** Campo de contraseña con botón para mostrar u ocultar. */
export function PasswordField({ label, icon: Icon, invalid, ...input }: FieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <label className={`field ${invalid ? 'field--invalid' : ''}`}>
      <span className="sr-only">{label}</span>
      <Icon className="field__icon" aria-hidden="true" />
      <input
        type={visible ? 'text' : 'password'}
        placeholder={label}
        aria-invalid={invalid || undefined}
        {...input}
      />
      <button
        type="button"
        className="field__toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`}
      >
        {visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
      </button>
    </label>
  )
}
