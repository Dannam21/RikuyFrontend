import type { ReactNode } from 'react'
import { ChevronLeft } from 'lucide-react'
import Logo from './Logo'
import ShieldBadge from './ShieldBadge'
import HousesBackground from './HousesBackground'
import { MASCOTA } from '../data/mascotas'
import '../pages/Auth.css'

type AuthLayoutProps = {
  /** Primera parte del título, ej. "Inicia" */
  title: string
  /** Parte resaltada en la pastilla verde, ej. "sesión" */
  highlight: string
  subtitle: string
  /** Si se pasa, muestra el botón "atrás" arriba a la izquierda */
  onBack?: () => void
  children: ReactNode
}

/** Estructura común de Inicio de sesión y Registro (hero + tarjeta). */
export default function AuthLayout({ title, highlight, subtitle, onBack, children }: AuthLayoutProps) {
  return (
    <main className="login">
      <div className="login__blob login__blob--top" aria-hidden="true" />
      <div className="login__blob login__blob--right" aria-hidden="true" />

      <section className="login__hero">
        {onBack && (
          <button type="button" className="back-btn" onClick={onBack} aria-label="Volver">
            <ChevronLeft aria-hidden="true" />
          </button>
        )}

        <Logo className="login__logo" />

        <div className="login__hero-body">
          <div className="login__heading">
            <h1 className="login__title">
              {title} <span className="login__title-pill">{highlight}</span>
            </h1>
            <p className="login__subtitle">{subtitle}</p>
          </div>

          <div className="login__mascot-wrap">
            <img
              className="login__mascot"
              src={MASCOTA.lupa}
              alt="Mascota de Rikuy: un zancudo explorador con gorra verde y lupa"
            />
          </div>
        </div>

        <HousesBackground className="login__houses login__houses--hero" />
      </section>

      <section className="login__panel">
        {children}
        <ShieldBadge className="login__shield" />
        <HousesBackground className="login__houses login__houses--panel" />
      </section>
    </main>
  )
}
