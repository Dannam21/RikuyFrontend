import { useState, type ComponentType } from 'react'
import {
  ArrowRight,
  Bath,
  Baby,
  Car,
  Check,
  ChevronLeft,
  CookingPot,
  Flower2,
  HeartHandshake,
  Info,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  Sun,
  Trees,
  Users,
  WashingMachine,
} from 'lucide-react'
import Logo from '../components/Logo'
import Stepper from '../components/Stepper'
import MascotBubble from '../components/MascotBubble'
import DistrictPicker from '../components/DistrictPicker'
import HousesBackground from '../components/HousesBackground'
import { FUENTE_RIESGO } from '../data/distritos'
import mascota from '../assets/mascota.png'
import type { AmbienteId, Distrito, Hogar, NivelRiesgo } from '../types'
import './Auth.css'
import './HomeSetup.css'

type IconType = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>

const AMBIENTES: { id: AmbienteId; nombre: string; pista: string; icon: IconType }[] = [
  { id: 'patio', nombre: 'Patio', pista: 'Baldes, llantas, macetas', icon: Trees },
  { id: 'azotea', nombre: 'Azotea', pista: 'Tanques, fierros, cilindros', icon: Sun },
  { id: 'cocina', nombre: 'Cocina', pista: 'Bidones, ollas con agua', icon: CookingPot },
  { id: 'bano', nombre: 'Baño', pista: 'Baldes, sumideros', icon: Bath },
  { id: 'lavanderia', nombre: 'Lavandería', pista: 'Tinas, lavaderos', icon: WashingMachine },
  { id: 'jardin', nombre: 'Jardín', pista: 'Floreros, platos de macetas', icon: Flower2 },
  { id: 'cochera', nombre: 'Cochera', pista: 'Llantas, envases', icon: Car },
  { id: 'deposito', nombre: 'Depósito', pista: 'Cachivaches, botellas', icon: Package },
]

const RIESGO_TEXTO: Record<NivelRiesgo, { label: string; consejo: string }> = {
  alto: {
    label: 'ALTO',
    consejo: 'Te recomendaremos revisar tu casa dos veces por semana.',
  },
  medio: {
    label: 'MEDIO',
    consejo: 'Te recordaremos revisar tu casa una vez por semana.',
  },
  bajo: {
    label: 'BAJO',
    consejo: 'Igual vale la pena revisar tu casa cada semana.',
  },
}

const PASOS = ['Distrito', 'Tu hogar', 'Ambientes']

type HomeSetupProps = {
  nombre: string
  /** Datos ya guardados, para editar el hogar */
  inicial?: Hogar | null
  onComplete: (hogar: Hogar) => void
  onExit?: () => void
}

export default function HomeSetup({ nombre, inicial, onComplete, onExit }: HomeSetupProps) {
  const [paso, setPaso] = useState(0)
  const [dir, setDir] = useState<'next' | 'prev'>('next')
  const [distrito, setDistrito] = useState<Distrito | null>(inicial?.distrito ?? null)
  const [personas, setPersonas] = useState(inicial?.personas ?? 4)
  const [hayNinos, setHayNinos] = useState(inicial?.hayNinos ?? false)
  const [hayAdultosMayores, setHayAdultosMayores] = useState(inicial?.hayAdultosMayores ?? false)
  const [ambientes, setAmbientes] = useState<AmbienteId[]>(
    inicial?.ambientes ?? ['patio', 'cocina', 'bano'],
  )

  const primerNombre = nombre.trim().split(/\s+/)[0] || 'vecino'
  const puedeSeguir = paso === 0 ? !!distrito : paso === 1 ? personas >= 1 : ambientes.length > 0

  function ir(n: number) {
    setDir(n > paso ? 'next' : 'prev')
    setPaso(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function toggleAmbiente(id: AmbienteId) {
    setAmbientes((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))
  }

  // ---------- Confirmación ----------
  if (paso === 3 && distrito) {
    const hogar: Hogar = { distrito, personas, hayNinos, hayAdultosMayores, ambientes }
    return (
      <main className="setup-done">
        <div className="setup-done__content">
          <ShieldCheck className="setup-done__shield" aria-hidden="true" />
          <h1 className="setup-done__title">
            ¡Listo, <span>{primerNombre}!</span>
          </h1>
          <p className="setup-done__subtitle">Tu casa ya está registrada.</p>

          <ul className="setup-done__summary">
            <li>
              <MapPin aria-hidden="true" /> {distrito.nombre}
            </li>
            <li>
              <Users aria-hidden="true" /> {personas} {personas === 1 ? 'persona' : 'personas'}
            </li>
            <li>
              <Check aria-hidden="true" /> {ambientes.length}{' '}
              {ambientes.length === 1 ? 'ambiente' : 'ambientes'}
            </li>
          </ul>

          <img className="setup-done__mascot" src={mascota} alt="" aria-hidden="true" />

          <button type="button" className="btn btn--lime" onClick={() => onComplete(hogar)}>
            Ir al inicio <ArrowRight className="btn__arrow" aria-hidden="true" />
          </button>
          <button type="button" className="setup-done__edit" onClick={() => ir(2)}>
            Revisar mis datos
          </button>
        </div>
        <HousesBackground className="setup-done__houses" />
      </main>
    )
  }

  // ---------- Pasos 1 a 3 ----------
  return (
    <main className="setup">
      <div className="login__blob login__blob--top" aria-hidden="true" />

      <div className="setup__shell">
        <aside className="setup__side" aria-hidden="true">
          <Logo className="setup__logo" />
          <img className="setup__side-mascot" src={mascota} alt="" />
          <p className="setup__side-text">
            Con estos datos, Rikuy adapta los recordatorios y la revisión a tu casa.
          </p>
        </aside>

        <section className="setup__main">
          <header className="setup__header">
            {paso > 0 || onExit ? (
              <button
                type="button"
                className="back-btn back-btn--inline"
                onClick={() => (paso > 0 ? ir(paso - 1) : onExit?.())}
                aria-label="Volver"
              >
                <ChevronLeft aria-hidden="true" />
              </button>
            ) : (
              <span className="setup__header-spacer" />
            )}
            <h1 className="setup__title">Configura tu hogar</h1>
            <span className="setup__header-spacer" />
          </header>

          <Stepper total={3} current={paso} labels={PASOS} />

          <div key={paso} className={`setup__step setup__step--${dir}`}>
            {paso === 0 && (
              <>
                <MascotBubble>
                  ¿En qué distrito vives? Así sabré cómo está el dengue en tu zona.
                </MascotBubble>

                <div className="setup__card">
                  <DistrictPicker value={distrito} onChange={setDistrito} />
                </div>

                {distrito && (
                  <div className={`risk risk--${distrito.riesgo}`} role="status">
                    <div className="risk__head">
                      <span>Riesgo en tu zona:</span>
                      <strong className="risk__badge">{RIESGO_TEXTO[distrito.riesgo].label}</strong>
                    </div>
                    <p className="risk__tip">{RIESGO_TEXTO[distrito.riesgo].consejo}</p>
                    <p className="risk__source">
                      <Info aria-hidden="true" /> {FUENTE_RIESGO}
                    </p>
                  </div>
                )}
              </>
            )}

            {paso === 1 && (
              <>
                <MascotBubble>¿Quiénes viven en tu casa?</MascotBubble>

                <div className="setup__card counter">
                  <span className="counter__label">
                    <Users aria-hidden="true" /> Personas en casa
                  </span>
                  <div className="counter__controls">
                    <button
                      type="button"
                      className="counter__btn"
                      onClick={() => setPersonas((p) => Math.max(1, p - 1))}
                      disabled={personas <= 1}
                      aria-label="Quitar una persona"
                    >
                      <Minus aria-hidden="true" />
                    </button>
                    <output className="counter__value" aria-live="polite">
                      {personas}
                    </output>
                    <button
                      type="button"
                      className="counter__btn"
                      onClick={() => setPersonas((p) => Math.min(20, p + 1))}
                      disabled={personas >= 20}
                      aria-label="Agregar una persona"
                    >
                      <Plus aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <ToggleCard
                  icon={Baby}
                  label="Hay niños en casa"
                  checked={hayNinos}
                  onChange={setHayNinos}
                />
                <ToggleCard
                  icon={HeartHandshake}
                  label="Hay adultos mayores en casa"
                  checked={hayAdultosMayores}
                  onChange={setHayAdultosMayores}
                />

                <p className="setup__privacy">
                  <Lock aria-hidden="true" /> Tus datos están protegidos y solo se usan para cuidar
                  tu hogar.
                </p>
              </>
            )}

            {paso === 2 && (
              <>
                <MascotBubble>¿Qué ambientes tiene tu casa? Los revisaremos uno por uno.</MascotBubble>

                <div className="rooms" role="group" aria-label="Ambientes de tu casa">
                  {AMBIENTES.map(({ id, nombre: n, pista, icon: Icon }) => {
                    const on = ambientes.includes(id)
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`room ${on ? 'room--on' : ''}`}
                        aria-pressed={on}
                        onClick={() => toggleAmbiente(id)}
                      >
                        <span className="room__check" aria-hidden="true">
                          {on && <Check />}
                        </span>
                        <Icon className="room__icon" aria-hidden="true" />
                        <span className="room__name">{n}</span>
                        <span className="room__hint">{pista}</span>
                      </button>
                    )
                  })}
                </div>

                <p className="setup__counter-note">
                  {ambientes.length === 0
                    ? 'Elige al menos un ambiente.'
                    : `${ambientes.length} ${ambientes.length === 1 ? 'ambiente seleccionado' : 'ambientes seleccionados'}`}
                </p>
              </>
            )}
          </div>

          <div className="setup__footer">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!puedeSeguir}
              onClick={() => ir(paso + 1)}
            >
              {paso === 2 ? '¡Listo, registrar mi casa!' : 'Siguiente'}
              <ArrowRight className="btn__arrow" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}

function ToggleCard({
  icon: Icon,
  label,
  checked,
  onChange,
}: {
  icon: IconType
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className={`toggle-card ${checked ? 'toggle-card--on' : ''}`}>
      <span className="toggle-card__icon">
        <Icon aria-hidden="true" />
      </span>
      <span className="toggle-card__label">{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="check__box toggle-card__box" aria-hidden="true" />
    </label>
  )
}
