import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, Loader2, Mail, MailCheck, Send } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { Field } from '../components/Field'
import { EMAIL_RE } from '../utils/validation'
import { mensajeDeError } from '../utils/errores'

const ESPERA_SEGUNDOS = 30

type ForgotPasswordProps = {
  /** Correo que la persona ya había escrito en el login, para no pedirlo dos veces */
  emailInicial?: string
  /** Envía el correo de recuperación. Con Firebase: sendPasswordResetEmail(auth, email) */
  onSend: (email: string) => Promise<void>
  onBack: () => void
}

export default function ForgotPassword({ emailInicial = '', onSend, onBack }: ForgotPasswordProps) {
  const [email, setEmail] = useState(emailInicial)
  const [enviando, setEnviando] = useState(false)
  const [enviadoA, setEnviadoA] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [espera, setEspera] = useState(0)

  // Cuenta regresiva para "Reenviar"
  useEffect(() => {
    if (espera <= 0) return
    const t = setTimeout(() => setEspera((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [espera])

  async function enviar(destino: string) {
    setError(null)
    setEnviando(true)
    try {
      await onSend(destino)
      setEnviadoA(destino)
      setEspera(ESPERA_SEGUNDOS)
    } catch (e) {
      setError(mensajeDeError(e, 'No pudimos enviar el correo. Revisa tu conexión e inténtalo otra vez.'))
    } finally {
      setEnviando(false)
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!EMAIL_RE.test(email.trim())) {
      setError('Escribe un correo electrónico válido.')
      return
    }
    enviar(email.trim())
  }

  return (
    <AuthLayout
      title="Recupera tu"
      highlight="contraseña"
      subtitle="Te enviaremos un enlace para crear una nueva."
      onBack={onBack}
    >
      {!enviadoA ? (
        <form className="login__card" onSubmit={onSubmit} noValidate>
          <h2 className="login__card-title">¿Olvidaste tu contraseña?</h2>
          <p className="forgot__text">Escribe el correo con el que creaste tu cuenta.</p>

          <Field
            label="Correo electrónico"
            icon={Mail}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={!!error && !EMAIL_RE.test(email.trim())}
            autoFocus={!emailInicial}
          />

          {error && (
            <p className="login__error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn--primary" disabled={enviando}>
            {enviando ? (
              <>
                <Loader2 className="spin" aria-hidden="true" /> Enviando…
              </>
            ) : (
              <>
                <Send aria-hidden="true" /> Enviar enlace
              </>
            )}
          </button>

          <button type="button" className="link forgot__back" onClick={onBack}>
            <ArrowLeft aria-hidden="true" /> Volver a iniciar sesión
          </button>
        </form>
      ) : (
        <div className="login__card forgot__done" role="status">
          <span className="forgot__icon" aria-hidden="true">
            <MailCheck />
          </span>
          <h2 className="forgot__title">Te enviamos un enlace</h2>
          <p className="forgot__text">
            Si existe una cuenta con <strong>{enviadoA}</strong>, recibirás un correo con un enlace para crear una
            nueva contraseña.
          </p>
          <p className="forgot__hint">¿No llega? Revisa también la carpeta de spam o correo no deseado.</p>

          {error && (
            <p className="login__error" role="alert">
              {error}
            </p>
          )}

          <button type="button" className="btn btn--primary" onClick={onBack}>
            Volver a iniciar sesión
          </button>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => enviar(enviadoA)}
            disabled={espera > 0 || enviando}
          >
            {enviando ? 'Enviando…' : espera > 0 ? `Reenviar en ${espera} s` : 'Reenviar correo'}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              setEnviadoA(null)
              setError(null)
            }}
          >
            Usar otro correo
          </button>
        </div>
      )}
    </AuthLayout>
  )
}
