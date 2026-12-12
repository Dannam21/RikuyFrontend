import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  CloudRain,
  Images,
  Info,
  LogOut,
  MapPin,
  Mic,
  ScanEye,
  Settings,
  Sparkles,
  Thermometer,
  UserRound,
  Users,
} from 'lucide-react'
import Logo from '../components/Logo'
import CasaIlustrada from '../components/CasaIlustrada'
import Contadores from '../components/ContadoresImpacto'
import { criaderosHoy, leerImpacto } from '../utils/impacto'
import { FUENTE_RIESGO } from '../data/distritos'
import { MASCOTA } from '../data/mascotas'
import { esAlertaActiva, obtenerAlerta, type AlertaZona } from '../services/alertas'
import { MODO_MISION, redactarMision, type MensajeMision } from '../services/mision'
import { elegirMision, type Mision, type TipoMision } from '../utils/mision'
import { marcarMisionHecha, misionHechaHoy } from '../utils/misionHecha'
import './Voice.css'
import { DIAS_ENTRE_REVISIONES } from '../utils/recordatorios'
import { useAtrasInterno } from '../utils/navegacion'
import './Alerts.css'
import type { AmbienteId, Hogar, NivelRiesgo, Progreso } from '../types'
import './HomeSetup.css'
import './Dashboard.css'

const RIESGO_LABEL: Record<NivelRiesgo, string> = { alto: 'ALTO', medio: 'MEDIO', bajo: 'BAJO' }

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
  onImpact: () => void
  /** Escaneo en vivo con la cámara (Gemini Live) */
  onLive: () => void
  /** Habla con Rikuy (chat por voz) */
  onVoice: () => void
  /** Comunidad Rikuy */
  onCommunity: () => void
  onLogout: () => void
  /** Aviso de sincronización con el servidor */
  aviso?: string | null
  onCloseAviso?: () => void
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
  onImpact,
  onLive,
  onVoice,
  onCommunity,
  onLogout,
  aviso,
  onCloseAviso,
}: DashboardProps) {
  // Se lee al entrar al inicio (al volver de una inspección ya trae lo nuevo)
  const [impacto] = useState(leerImpacto)
  const [alerta, setAlerta] = useState<AlertaZona | null>(null)
  const alertaActiva = alerta ? esAlertaActiva(alerta) : false

  // Revisa si hay una alerta en el distrito para encender la campanita (y para la misión)
  useEffect(() => {
    let vigente = true
    obtenerAlerta(hogar.distrito)
      .then((a) => vigente && setAlerta(a))
      .catch(() => vigente && setAlerta(null))
    return () => {
      vigente = false
    }
  }, [hogar.distrito])

  // Rikuy te guía: una sola misión para hoy, elegida con reglas
  const mision = useMemo(
    () => elegirMision({ hogar, progreso, cambioCasos: alerta?.cambioPorcentaje ?? null }),
    [hogar, progreso, alerta],
  )

  const primero = nombre.trim().split(/\s+/)[0] ?? ''
  const primerNombre = primero.charAt(0).toUpperCase() + primero.slice(1)
  const riesgo = hogar.distrito.riesgo

  const estados = hogar.ambientes.map((id) => ({
    id,
    estado: progreso.estados[id] ?? 'pendiente',
    pendientes: progreso.pendientes[id] ?? 0,
  }))
  const limpios = estados.filter((e) => e.estado === 'limpio').length
  const total = estados.length
  const porcentaje = total ? Math.round((limpios / total) * 100) : 0

  const proxima = proximaRevision(progreso.ultimaRevision, DIAS_ENTRE_REVISIONES[riesgo])

  const primerPendiente = estados.find((e) => e.estado !== 'limpio')?.id

  return (
    <main className="dash dash--con-fab">
      <div className="login__blob login__blob--top" aria-hidden="true" />

      <div className="dash__wrap">
        {aviso && (
          <p className="dash__sync" role="status">
            <span>{aviso}</span>
            {onCloseAviso && (
              <button type="button" onClick={onCloseAviso} aria-label="Cerrar aviso">
                ×
              </button>
            )}
          </p>
        )}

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
            <UserMenu onProfile={onProfile} onEditHome={onEditHome} onVoice={onVoice} onLogout={onLogout} />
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
            {/* Tarjeta principal: la misión de hoy */}
            {mision ? (
              <MisionCard
                key={mision.id}
                mision={mision}
                hogar={hogar}
                proxima={proxima.texto}
                limpios={limpios}
                total={total}
                porcentaje={porcentaje}
                onEmpezar={() => onStartInspection(mision.ambiente ?? primerPendiente)}
              />
            ) : (
              <section className="hero-card" aria-labelledby="hero-title">
                <div className="hero-card__text">
                  <h2 id="hero-title" className="hero-card__title">
                    Mantén tu casa libre de zancudos
                  </h2>
                  <button type="button" className="btn btn--lime hero-card__btn" onClick={onEditHome}>
                    Elegir mis ambientes
                  </button>
                </div>
                <img className="hero-card__mascot" src={MASCOTA.lupa} alt="" aria-hidden="true" />
              </section>
            )}

            {/* Ambientes */}
            <section className="dash__section" aria-labelledby="rooms-title">
              <div className="dash__section-head">
                <h2 id="rooms-title">Mi casa</h2>
                <button type="button" className="link" onClick={onEditHome}>
                  Editar
                </button>
              </div>

              <p className="casa__hint">Toca un ambiente para revisarlo.</p>
              <CasaIlustrada
                ambientes={hogar.ambientes}
                estados={progreso.estados}
                pendientes={progreso.pendientes}
                onSelect={(id) => onStartInspection(id)}
                destacado={mision?.ambiente}
              />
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

            <ImpactoCard
              criaderos={impacto.criaderos}
              hoy={criaderosHoy(impacto)}
              protegidos={limpios}
              total={total}
              racha={progreso.racha}
              fotos={impacto.correcciones.filter((c) => c.despues).slice(0, 3).map((c) => ({ id: c.id, src: c.despues!, lugar: c.lugar }))}
              totalFotos={impacto.correcciones.length}
              onOpen={onImpact}
            />

            <div className="quick">
              <button type="button" className="quick__btn quick__btn--live" onClick={onLive}>
                <span className="quick__icon">
                  <ScanEye aria-hidden="true" />
                </span>
                <span className="quick__text">
                  <strong>Escaneo en vivo</strong>
                  <span>Rikuy mira con tu cámara</span>
                </span>
                <ChevronRight className="quick__chev" aria-hidden="true" />
              </button>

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

              <button type="button" className="quick__btn quick__btn--community" onClick={onCommunity}>
                <span className="quick__icon">
                  <Users aria-hidden="true" />
                </span>
                <span className="quick__text">
                  <strong>Comunidad Rikuy</strong>
                  <span>Consejos, retos y avisos de tu municipalidad</span>
                </span>
                <ChevronRight className="quick__chev" aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      </div>

      <button type="button" className="fab-voz" onClick={onVoice}>
        <span className="fab-voz__icon">
          <Mic aria-hidden="true" />
        </span>
        Habla con Rikuy
      </button>
    </main>
  )
}

/** Tarjeta "Tu impacto": contadores que crecen con el uso y las últimas fotos corregidas. */
function ImpactoCard({
  criaderos,
  hoy,
  protegidos,
  total,
  racha,
  fotos,
  totalFotos,
  onOpen,
}: {
  criaderos: number
  hoy: number
  protegidos: number
  total: number
  racha: number
  fotos: { id: string; src: string; lugar: string }[]
  totalFotos: number
  onOpen: () => void
}) {
  return (
    <section className="mini-card impacto" aria-labelledby="impacto-title">
      <div className="impacto__head">
        <h2 id="impacto-title">Tu impacto</h2>
        {hoy > 0 && <span className="impacto__hoy">+{hoy} hoy</span>}
      </div>
      <Contadores criaderos={criaderos} protegidos={protegidos} total={total} racha={racha} compacto />

      {fotos.length > 0 ? (
        <ul className="impacto__fotos" aria-label="Últimas correcciones">
          {fotos.map((f) => (
            <li key={f.id}>
              <img src={f.src} alt={`${f.lugar}, después de corregir`} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="impacto__vacio">Corrige un criadero y verifica con foto: aquí verás el antes y el después.</p>
      )}

      <button type="button" className="impacto__link" onClick={onOpen}>
        <Images aria-hidden="true" /> {totalFotos > 0 ? `Ver antes y después (${totalFotos})` : 'Ver mi impacto'}
        <ChevronRight aria-hidden="true" />
      </button>
    </section>
  )
}

const POSE: Record<TipoMision, string> = {
  corregir: MASCOTA.checklist,
  revisar: MASCOTA.lupa,
  repaso: MASCOTA.binoculares,
  habito: MASCOTA.escudo,
}

/** Tarjeta "Rikuy te guía": la misión de hoy, con su porqué. */
function MisionCard({
  mision,
  hogar,
  proxima,
  limpios,
  total,
  porcentaje,
  onEmpezar,
}: {
  mision: Mision
  hogar: Hogar
  proxima: string
  limpios: number
  total: number
  porcentaje: number
  onEmpezar: () => void
}) {
  const [mensaje, setMensaje] = useState<MensajeMision>({ texto: mision.texto, redactadoPor: 'reglas' })
  const [porque, setPorque] = useState(false)
  const [hecha, setHecha] = useState(() => mision.tipo === 'habito' && misionHechaHoy(mision.id))

  // Gemma (desde el backend) puede redactar el mensaje; si no hay backend, queda el de las reglas
  useEffect(() => {
    const ctrl = new AbortController()
    setMensaje({ texto: mision.texto, redactadoPor: 'reglas' })
    redactarMision(mision, hogar, ctrl.signal).then((m) => !ctrl.signal.aborted && setMensaje(m))
    return () => ctrl.abort()
  }, [mision, hogar])

  function cumplir() {
    marcarMisionHecha(mision.id)
    setHecha(true)
  }

  const esHabito = mision.tipo === 'habito'
  const idRazones = `razones-${mision.id}`

  return (
    <section
      className={`hero-card mision ${hecha ? 'mision--hecha' : ''}`}
      aria-labelledby="mision-title"
      aria-describedby="mision-guia"
    >
      <span id="mision-guia" className="sr-only">Rikuy te guía</span>
      <div className="mision__head">
        <div className="mision__head-text">
          <p className="hero-card__eyebrow">
            <Sparkles aria-hidden="true" /> Tu misión de hoy
          </p>
          <h2 id="mision-title" className="hero-card__title mision__title">
            {hecha ? '¡Misión cumplida!' : mision.titulo}
          </h2>
        </div>
        <img className="mision__mascot" src={hecha ? MASCOTA.ok : POSE[mision.tipo]} alt="" aria-hidden="true" />
      </div>

      <p className="mision__bubble" aria-live="polite">
        {hecha ? 'Gracias por cuidar tu casa. Mañana te doy otra misión.' : mensaje.texto}
      </p>

      <div className="mision__meta">
        {!hecha && (
          <span>
            <Clock aria-hidden="true" /> {mision.minutos} min
          </span>
        )}
        <span>
          <CalendarClock aria-hidden="true" /> {proxima}
        </span>
      </div>

      <div className="hero-card__progress mision__progress">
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

      {!hecha && (
        <button type="button" className="btn btn--lime hero-card__btn" onClick={esHabito ? cumplir : onEmpezar}>
          {esHabito ? <Check aria-hidden="true" /> : <Camera aria-hidden="true" />} {mision.cta}
        </button>
      )}

      <button
        type="button"
        className={`mision__why ${porque ? 'mision__why--open' : ''}`}
        aria-expanded={porque}
        aria-controls={idRazones}
        onClick={() => setPorque((v) => !v)}
      >
        ¿Por qué esta misión? <ChevronDown aria-hidden="true" />
      </button>
      {porque && (
        <div id={idRazones} className="mision__razones">
          <ul>
            {mision.razones.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="mision__fuente">
            {mensaje.redactadoPor === 'gemma'
              ? 'Rikuy eligió la misión con reglas y Gemma redactó el mensaje.'
              : MODO_MISION === 'backend'
                ? 'Rikuy eligió la misión con reglas (Gemma no respondió, se usa el mensaje base).'
                : 'Rikuy eligió la misión con reglas. Más adelante, Gemma redactará el mensaje.'}
          </p>
        </div>
      )}
    </section>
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
  onVoice,
  onLogout,
}: {
  onProfile: () => void
  onEditHome: () => void
  onVoice: () => void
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
          <button type="button" role="menuitem" onClick={onVoice}>
            <Mic aria-hidden="true" /> Habla con Rikuy
          </button>
          <button type="button" role="menuitem" onClick={onLogout}>
            <LogOut aria-hidden="true" /> Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}
