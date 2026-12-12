import { useState, type FormEvent } from 'react'
import { ArrowRight, Lock, Mail, User, Loader2, CheckCircle2, Circle } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Field, PasswordField } from '../components/Field'
import { EMAIL_RE, MIN_PASSWORD } from '../utils/validation'
import { mensajeDeError } from '../utils/errores'

export type RegisterData = {
  name: string
  email: string
  password: string
}

type RegisterProps = {
  onRegister: (data: RegisterData) => Promise<void>
  onGoToLogin: () => void
}

export default function Register({ onRegister, onGoToLogin }: RegisterProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const longEnough = password.length >= MIN_PASSWORD
  const matches = confirm.length > 0 && password === confirm

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitted(true)
    setError(null)

    if (name.trim().length < 2) return setError('Escribe tu nombre.')
    if (!EMAIL_RE.test(email.trim())) return setError('Escribe un correo electrónico válido.')
    if (!longEnough) return setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`)
    if (!matches) return setError('Las contraseñas no coinciden.')

    try {
      setLoading(true)
      await onRegister({ name: name.trim(), email: email.trim(), password })
    } catch (e) {
      setError(mensajeDeError(e, 'No pudimos crear tu cuenta. Es posible que el correo ya esté registrado.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title="Crea tu"
      highlight="cuenta"
      subtitle="Únete a Rikuy y protege a tu familia del dengue."
      onBack={onGoToLogin}
    >
      <form className="login__card login__card--compact" onSubmit={handleSubmit} noValidate>
        <h2 className="login__card-title">Crea tu cuenta</h2>

        <Field
          label="Nombre completo"
          icon={User}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          invalid={submitted && name.trim().length < 2}
        />

        <Field
          label="Correo electrónico"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          invalid={submitted && !EMAIL_RE.test(email.trim())}
        />

        <PasswordField
          label="Contraseña"
          icon={Lock}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          invalid={submitted && !longEnough}
        />

        <PasswordField
          label="Confirmar contraseña"
          icon={Lock}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          invalid={submitted && !matches}
        />

        <ul className="rules" aria-live="polite">
          <li className={longEnough ? 'rules__ok' : ''}>
            {longEnough ? <CheckCircle2 aria-hidden="true" /> : <Circle aria-hidden="true" />}
            Mínimo {MIN_PASSWORD} caracteres
          </li>
          <li className={matches ? 'rules__ok' : ''}>
            {matches ? <CheckCircle2 aria-hidden="true" /> : <Circle aria-hidden="true" />}
            Las contraseñas coinciden
          </li>
        </ul>

        {error && (
          <p className="login__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--primary" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="spin" aria-hidden="true" /> Creando cuenta…
            </>
          ) : (
            <>
              Registrarme <ArrowRight className="btn__arrow" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="divider">
          <span>
            ¿Ya tienes una cuenta?{' '}
            <button type="button" className="link" onClick={onGoToLogin}>
              Inicia sesión
            </button>
          </span>
        </div>
      </form>
    </AuthLayout>
  )
}
