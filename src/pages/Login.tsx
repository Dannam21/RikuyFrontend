import { useState, type FormEvent } from 'react'
import { ArrowRight, Lock, Mail, UserPlus, Loader2 } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Field, PasswordField } from '../components/Field'
import { EMAIL_RE } from '../utils/validation'

export type LoginData = {
  email: string
  password: string
  remember: boolean
}

type LoginProps = {
  onLogin: (data: LoginData) => Promise<void>
  onCreateAccount?: () => void
  onForgotPassword?: () => void
  /** Acceso al panel para promotores de salud */
  onOpenPanel?: () => void
}

export default function Login({ onLogin, onCreateAccount, onForgotPassword, onOpenPanel }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const emailInvalid = !!error && !EMAIL_RE.test(email.trim())

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!EMAIL_RE.test(email.trim())) {
      setError('Escribe un correo electrónico válido.')
      return
    }
    if (!password) {
      setError('Escribe tu contraseña.')
      return
    }

    try {
      setLoading(true)
      await onLogin({ email: email.trim(), password, remember })
    } catch {
      setError('No pudimos iniciar sesión. Revisa tus datos e inténtalo otra vez.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Inicia" highlight="sesión" subtitle="Continúa cuidando tu hogar del dengue.">
      <form className="login__card" onSubmit={handleSubmit} noValidate>
        <h2 className="login__card-title">Ingresa a tu cuenta</h2>

        <Field
          label="Correo electrónico"
          icon={Mail}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          invalid={emailInvalid}
        />

        <PasswordField
          label="Contraseña"
          icon={Lock}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <div className="login__row">
          <label className="check">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            <span className="check__box" aria-hidden="true" />
            Recordarme
          </label>
          <button type="button" className="link" onClick={onForgotPassword}>
            ¿Olvidaste tu contraseña?
          </button>
        </div>

        {error && (
          <p className="login__error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--primary" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="spin" aria-hidden="true" /> Ingresando…
            </>
          ) : (
            <>
              Iniciar sesión <ArrowRight className="btn__arrow" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="divider">
          <span>¿Aún no tienes una cuenta?</span>
        </div>

        <button type="button" className="btn btn--outline" onClick={onCreateAccount}>
          <UserPlus aria-hidden="true" /> Crear una cuenta
        </button>

        {onOpenPanel && (
          <button type="button" className="link login__promoter" onClick={onOpenPanel}>
            ¿Eres promotor de salud? Entra al panel comunitario
          </button>
        )}
      </form>
    </AuthLayout>
  )
}
