import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  CircleDashed,
  CloudRain,
  Flame,
  Info,
  LogOut,
  MapPin,
  Settings,
  Thermometer,
  UserRound,
} from 'lucide-react'
import Logo from '../components/Logo'
import { AMBIENTE_POR_ID } from '../data/ambientes'
import { FUENTE_RIESGO } from '../data/distritos'
import { MASCOTA } from '../data/mascotas'
import { esAlertaActiva, obtenerAlerta } from '../services/alertas'
import { DIAS_ENTRE_REVISIONES } from '../utils/recordatorios'
import { useAtrasInterno } from '../utils/navegacion'
import './Alerts.css'
import type { AmbienteId, EstadoAmbiente, Hogar, NivelRiesgo, Progreso } from '../types'
import './HomeSetup.css'
import './Dashboard.css'

const RIESGO_LABEL: Record<NivelRiesgo, string> = { alto: 'ALTO', medio: 'MEDIO', bajo: 'BAJO' }

const ESTADO_INFO: Record<EstadoAmbiente, { label: string; icon: typeof Check }> = {
  pendiente: { label: 'Sin revisar', icon: CircleDashed },
  hallazgos: { label: 'Con hallazgos', icon: AlertTriangle },
  limpio: { label: 'Limpio', icon: Check },
}

type DashboardProps = {
  nombre: string
  hogar: Hogar
  progreso: Progreso
  onStartInspection: (ambiente?: AmbienteId) => void
  onFlooded: () => void
  onFever: () => void
  onAlerts: () => void
  onEditHome: () => void
  onProfile: () => void
  onLogout: () => void
}

export default function Dashboard({
  nombre,
  hogar,
  progreso,
  onStartInspection,
  onFlooded,
  onFever,
  onAlerts,
  onEditHome,
  onProfile,
  onLogout,
}: DashboardProps) {
  const [alertaActiva, setAlertaActiva] = useState(false)

  // Revisa si hay una alerta en el distrito para encender la campanita
  useEffect(() => {
    let vigente = true
    obtenerAlerta(hogar.distrito)
      .then((a) => vigente && setAlertaActiva(esAlertaActiva(a)))
      .catch(() => vigente && setAlertaActiva(false))
    return () => {
      vigente = false
    }
  }, [hogar.distrito])

  const primero = nombre.trim().split(/\s+/)[0] ?? ''
  const primerNombre = primero.charAt(0).toUpperCase() + primero.slice(1)
  const riesgo = hogar.distrito.riesgo

  const estados = hogar.ambientes.map((id) => ({
    id,
    estado: progreso.estados[id] ?? 'pendiente',
    pendientes: progreso.pendientes[id] ?? 0,
  }))
  const limpios = estados.filter((e) => e.estado === 'limpio').length
  const conHallazgos = estados.filter((e) => e.estado === 'hallazgos').length
  const total = estados.length
  const porcentaje = total ? Math.round((limpios / total) * 100) : 0

  const proxima = proximaRevision(progreso.ultimaRevision, DIAS_ENTRE_REVISIONES[riesgo])

  // Texto y destino del botón principal
  const primerPendiente = estados.find((e) => e.estado !== 'limpio')?.id
  const ctaTexto =
    progreso.ultimaRevision === null && limpios === 0 && conHallazgos === 0
      ? 'Revisar mi casa'
      : conHallazgos > 0
        ? 'Corregir hallazgos'
        : limpios === total
          ? 'Revisar de nuevo'
          : 'Continuar revisión'

  return (
    <main className="dash">
      <div className="login__blob login__blob--top" aria-hidden="true" />

      <div className="dash__wrap">
        {/* Encabezado */}
        <header className="dash__header">
          <Logo className="dash__logo" />
          <div className="dash__header-actions">
            <button
              type="button"
              className={`bell ${alertaActiva ? 'bell--on' : ''}`}
              onClick={onAlerts}
              aria-label={alertaActiva ? 'Alertas de tu zona: hay una alerta nueva' : 'Alertas de tu zona'}
            >
              <Bell aria-hidden="true" />
              {alertaActiva && <span className="bell__dot" aria-hidden="true" />}
            </button>
            <UserMenu onProfile={onProfile} onEditHome={onEditHome} onLogout={onLogout} />
          </div>
        </header>

        <section className="dash__greeting">
          <div>
            <h1 className="dash__hello">
              Hola{primerNombre ? `, ${primerNombre}` : ''} 👋
            </h1>
            <p className="dash__place">
              <MapPin aria-hidden="true" /> {hogar.distrito.nombre}, {hogar.distrito.departamento}
            </p>
          </div>
        </section>

        <div className="dash__grid">
          {/* Columna principal */}
          <div className="dash__col">
            {/* Tarjeta principal: revisar mi casa */}
            <section className="hero-card" aria-labelledby="hero-title">
              <div className="hero-card__text">
                <p className="hero-card__eyebrow">
                  <CalendarClock aria-hidden="true" /> {proxima.texto}
                </p>
                <h2 id="hero-title" className="hero-card__title">
                  {limpios === total && total > 0
                    ? '¡Tu casa está libre de criaderos!'
                    : 'Mantén tu casa libre de zancudos'}
                </h2>

                <div className="hero-card__progress">
                  <div
                    className="progress"
                    role="progressbar"
                    aria-valuenow={limpios}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    aria-label="Ambientes limpios"
                  >
                    <span style={{ width: `${porcentaje}%` }} />
                  </div>
                  <span className="hero-card__count">
                    {limpios} de {total} ambientes limpios
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn--lime hero-card__btn"
                  onClick={() => onStartInspection(primerPendiente)}
                >
                  <Camera aria-hidden="true" /> {ctaTexto}
                </button>
              </div>
              <img className="hero-card__mascot" src={MASCOTA.lupa} alt="" aria-hidden="true" />
            </section>

            {/* Ambientes */}
            <section className="dash__section" aria-labelledby="rooms-title">
              <div className="dash__section-head">
                <h2 id="rooms-title">Mi casa</h2>
                <button type="button" className="link" onClick={onEditHome}>
                  Editar
                </button>
              </div>

              <ul className="room-list">
                {estados.map(({ id, estado, pendientes }) => {
                  const amb = AMBIENTE_POR_ID[id]
                  const Icon = amb.icon
                  const Est = ESTADO_INFO[estado].icon
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={`room-row room-row--${estado}`}
                        onClick={() => onStartInspection(id)}
                      >
                        <span className="room-row__icon">
                          <Icon aria-hidden="true" />
                        </span>
                        <span className="room-row__body">
                          <span className="room-row__name">{amb.nombre}</span>
                          <span className="room-row__status">
                            <Est aria-hidden="true" />
                            {estado === 'hallazgos' && pendientes > 0
                              ? `${pendientes} por corregir`
                              : ESTADO_INFO[estado].label}
                          </span>
                        </span>
                        <ChevronRight className="room-row__chev" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          {/* Columna lateral */}
          <aside className="dash__col dash__col--side">
            <section className={`mini-card risk-mini risk-mini--${riesgo}`}>
              <div className="risk-mini__head">
                <span>Riesgo en tu zona</span>
                <strong className="risk__badge">{RIESGO_LABEL[riesgo]}</strong>
              </div>
              <p className="risk-mini__tip">
                {riesgo === 'alto'
                  ? 'Hay muchos casos cerca. Revisa tu casa cada 3 días.'
                  : 'Revisa tu casa al menos una vez por semana.'}
              </p>
              <p className="risk__source">
                <Info aria-hidden="true" /> {FUENTE_RIESGO}
              </p>
              <button type="button" className="risk-mini__link" onClick={onAlerts}>
                Ver alertas de mi zona
              </button>
            </section>

            <section className="mini-card streak">
              <span className={`streak__flame ${progreso.racha > 0 ? 'streak__flame--on' : ''}`}>
                <Flame aria-hidden="true" />
              </span>
              <div>
                <p className="streak__value">
                  {progreso.racha} {progreso.racha === 1 ? 'semana' : 'semanas'}
                </p>
                <p className="streak__text">
                  {progreso.racha > 0
                    ? 'seguidas cuidando tu casa. ¡Sigue así!'
                    : 'Revisa tu casa esta semana para empezar tu racha.'}
                </p>
              </div>
            </section>

            <div className="quick">
              <button type="button" className="quick__btn quick__btn--rain" onClick={onFlooded}>
                <span className="quick__icon">
                  <CloudRain aria-hidden="true" />
                </span>
                <span className="quick__text">
                  <strong>Casa inundada</strong>
                  <span>Después de lluvias fuertes</span>
                </span>
                <ChevronRight className="quick__chev" aria-hidden="true" />
              </button>

              <button type="button" className="quick__btn quick__btn--fever" onClick={onFever}>
                <span className="quick__icon">
                  <Thermometer aria-hidden="true" />
                </span>
                <span className="quick__text">
                  <strong>¿Alguien tiene fiebre?</strong>
                  <span>Signos de alarma y dónde acudir</span>
                </span>
                <ChevronRight className="quick__chev" aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

/** Calcula el texto de la próxima revisión. */
function proximaRevision(ultima: string | null, cadaDias: number) {
  if (!ultima) return { texto: 'Aún no revisas tu casa', vencida: true }
  // "2026-12-09" se interpreta como fecha local (no UTC), para no correrse un día
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ultima)
  const proxima = soloFecha
    ? new Date(+soloFecha[1], +soloFecha[2] - 1, +soloFecha[3])
    : new Date(ultima)
  proxima.setDate(proxima.getDate() + cadaDias)
  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)
  proxima.setHours(0, 0, 0, 0)
  const dias = Math.round((proxima.getTime() - hoy.getTime()) / 86_400_000)
  if (dias <= 0) return { texto: 'Hoy toca revisar tu casa', vencida: true }
  if (dias === 1) return { texto: 'Próxima revisión: mañana', vencida: false }
  return { texto: `Próxima revisión en ${dias} días`, vencida: false }
}

/** Botón de usuario con menú (editar hogar, cerrar sesión). */
function UserMenu({
  onProfile,
  onEditHome,
  onLogout,
}: {
  onProfile: () => void
  onEditHome: () => void
  onLogout: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  // Botón atrás del celular: cierra el menú
  useAtrasInterno(() => {
    setOpen(false)
    return true
  }, open)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node))
        setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="user-menu__btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menú de usuario"
        onClick={() => setOpen((o) => !o)}
      >
        <UserRound aria-hidden="true" />
      </button>
      {open && (
        <div className="user-menu__list" role="menu">
          <button type="button" role="menuitem" onClick={onProfile}>
            <UserRound aria-hidden="true" /> Mi perfil
          </button>
          <button type="button" role="menuitem" onClick={onEditHome}>
            <Settings aria-hidden="true" /> Editar mi hogar
          </button>
          <button type="button" role="menuitem" onClick={onLogout}>
            <LogOut aria-hidden="true" /> Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}
