import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, Lock, Mail, UserPlus, Loader2 } from 'lucide-react'
import Logo from '../components/Logo'
import ShieldBadge from '../components/ShieldBadge'
import HousesBackground from '../components/HousesBackground'
import mascota from '../assets/mascota.png'
import './Login.css'

export type LoginData = {
  email: string
  password: string
  remember: boolean
}

type LoginProps = {
  onLogin: (data: LoginData) => Promise<void>
  onCreateAccount?: () => void
  onForgotPassword?: () => void
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function Login({ onLogin, onCreateAccount, onForgotPassword }: LoginProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!EMAIL_RE.test(email.trim())) {
      setError('Escribe un correo electrónico válido.')
      return
    }
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.')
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
    <main className="login">
      <div className="login__blob login__blob--top" aria-hidden="true" />
      <div className="login__blob login__blob--right" aria-hidden="true" />

      {/* Panel de bienvenida (arriba en celular, izquierda en laptop) */}
      <section className="login__hero">
        <Logo className="login__logo" />

        <div className="login__hero-body">
          <div className="login__heading">
            <h1 className="login__title">
              Inicia <span className="login__title-pill">sesión</span>
            </h1>
            <p className="login__subtitle">Continúa cuidando tu hogar del dengue.</p>
          </div>

          <div className="login__mascot-wrap">
            <img
              className="login__mascot"
              src={mascota}
              alt="Mascota de Rikuy: un zancudo explorador con gorra verde y lupa"
            />
          </div>
        </div>

        <HousesBackground className="login__houses login__houses--hero" />
      </section>

      {/* Formulario */}
      <section className="login__panel">
        <form className="login__card" onSubmit={handleSubmit} noValidate>
          <h2 className="login__card-title">Ingresa a tu cuenta</h2>

          <label className="field">
            <span className="sr-only">Correo electrónico</span>
            <Mail className="field__icon" aria-hidden="true" />
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error && !EMAIL_RE.test(email.trim())}
            />
          </label>

          <label className="field">
            <span className="sr-only">Contraseña</span>
            <Lock className="field__icon" aria-hidden="true" />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="field__toggle"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
            </button>
          </label>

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
        </form>

        <ShieldBadge className="login__shield" />
        <HousesBackground className="login__houses login__houses--panel" />
      </section>
    </main>
  )
}
