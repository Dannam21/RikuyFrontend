import { useCallback, useEffect, useState } from 'react'
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  Info,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react'
import MascotBubble from '../components/MascotBubble'
import { MASCOTA } from '../data/mascotas'
import { esAlertaActiva, obtenerAlerta, type AlertaZona } from '../services/alertas'
import { textoFrecuencia } from '../utils/recordatorios'
import type { Distrito, NivelRiesgo } from '../types'
import './HomeSetup.css'
import './Dashboard.css'
import './Alerts.css'

const RIESGO_LABEL: Record<NivelRiesgo, string> = { alto: 'Alto', medio: 'Medio', bajo: 'Bajo' }

type AlertsProps = {
  distrito: Distrito
  onBack: () => void
  onInspect: () => void
  onFever: () => void
}

export default function Alerts({ distrito, onBack, onInspect, onFever }: AlertsProps) {
  const [alerta, setAlerta] = useState<AlertaZona | null>(null)
  const [error, setError] = useState(false)
  const [verInfo, setVerInfo] = useState(false)

  const cargar = useCallback(async () => {
    setError(false)
    setAlerta(null)
    try {
      setAlerta(await obtenerAlerta(distrito))
    } catch (e) {
      console.error(e)
      setError(true)
    }
  }, [distrito])

  useEffect(() => {
    cargar()
  }, [cargar])

  return (
    <main className="dash alerts">
      <div className="insp__wrap">
        <header className="setup__header">
          <button type="button" className="back-btn back-btn--inline" onClick={onBack} aria-label="Volver al inicio">
            <ChevronLeft aria-hidden="true" />
          </button>
          <h1 className="setup__title">Alertas de tu zona</h1>
          <span className="setup__header-spacer" />
        </header>

        {!alerta && !error && (
          <div className="alerts__loading" role="status">
            <Loader2 className="spin" aria-hidden="true" /> Revisando la situación en {distrito.nombre}…
          </div>
        )}

        {error && (
          <div className="insp__view">
            <MascotBubble img={MASCOTA.duda}>No pude revisar las alertas de tu zona.</MascotBubble>
            <p className="login__error" role="alert">
              Revisa tu conexión e inténtalo otra vez.
            </p>
            <button type="button" className="btn btn--primary" onClick={cargar}>
              Reintentar
            </button>
          </div>
        )}

        {alerta && <Contenido alerta={alerta} distrito={distrito} verInfo={verInfo} setVerInfo={setVerInfo} onInspect={onInspect} onFever={onFever} />}
      </div>
    </main>
  )
}

function Contenido({
  alerta,
  distrito,
  verInfo,
  setVerInfo,
  onInspect,
  onFever,
}: {
  alerta: AlertaZona
  distrito: Distrito
  verInfo: boolean
  setVerInfo: (v: boolean) => void
  onInspect: () => void
  onFever: () => void
}) {
  const activa = esAlertaActiva(alerta)
  const cambio = alerta.cambioPorcentaje
  const sube = (cambio ?? 0) > 0
  const baja = (cambio ?? 0) < 0
  const Tendencia = sube ? TrendingUp : baja ? TrendingDown : Minus
  const frecuencia = textoFrecuencia(alerta.riesgo)
  const fecha = new Date(alerta.actualizado).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })

  return (
    <div className="insp__view">
      {/* Mensaje de la mascota */}
      <MascotBubble img={activa ? MASCOTA.megafono : MASCOTA.escudo} className="alerts__bubble">
        {activa ? (
          <>
            <strong>¡Atención!</strong>{' '}
            {sube ? 'Los casos de dengue están aumentando en tu distrito.' : 'Tu distrito tiene riesgo alto de dengue.'}
          </>
        ) : (
          <>Tu zona está más tranquila, pero sigue revisando tu casa cada semana.</>
        )}
      </MascotBubble>

      {alerta.demo && (
        <p className="demo-note">
          <Sparkles aria-hidden="true" />
          <span>
            <strong>Modo demo:</strong> estos datos son de ejemplo, no son reales. Se reemplazarán con los
            datos del CDC-Minsa cuando el backend esté listo.
          </span>
        </p>
      )}

      {/* Nivel de riesgo */}
      <section className={`zone-risk zone-risk--${alerta.riesgo}`}>
        {alerta.riesgo === 'bajo' ? (
          <ShieldCheck className="zone-risk__icon" aria-hidden="true" />
        ) : (
          <AlertTriangle className="zone-risk__icon" aria-hidden="true" />
        )}
        <div className="zone-risk__body">
          <p className="zone-risk__title">Riesgo: {RIESGO_LABEL[alerta.riesgo]}</p>
          <p className="zone-risk__place">
            {alerta.distrito}, {distrito.departamento}
          </p>
        </div>
        <span className={`bars bars--${alerta.riesgo}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </section>

      {/* Tendencia */}
      {cambio !== null && (
        <section className={`trend ${sube ? 'trend--up' : baja ? 'trend--down' : ''}`}>
          <span className="trend__icon">
            <Tendencia aria-hidden="true" />
          </span>
          <div className="trend__body">
            <p className="trend__value">
              {sube ? '+' : ''}
              {cambio}%
            </p>
            <p className="trend__text">
              {sube ? 'más' : baja ? 'menos' : 'igual cantidad de'} casos en tu zona (últimos {alerta.periodoDias} días)
              {alerta.casosPeriodo !== null && ` · ${alerta.casosPeriodo} casos`}
            </p>
          </div>
          <button
            type="button"
            className="trend__info"
            aria-expanded={verInfo}
            aria-label="¿Qué significa esto?"
            onClick={() => setVerInfo(!verInfo)}
          >
            <Info aria-hidden="true" />
          </button>
        </section>
      )}

      {verInfo && (
        <section className="explain" role="note">
          <p className="explain__title">¿Qué significa esto?</p>
          <p>
            Comparamos los casos de dengue reportados en tu distrito en los últimos {alerta.periodoDias} días con
            los {alerta.periodoDias} días anteriores. Cuando suben, hay más zancudos infectados cerca y es más
            importante eliminar los criaderos de tu casa.
          </p>
        </section>
      )}

      {/* Recordatorios */}
      <section className={`reminders ${alerta.riesgo === 'alto' ? 'reminders--alto' : ''}`}>
        <CalendarDays className="reminders__icon" aria-hidden="true" />
        <div>
          <p className="reminders__title">Tus recordatorios</p>
          <p className="reminders__text">
            {alerta.riesgo === 'alto' ? 'Ahora te recordaremos' : 'Te recordaremos'} revisar tu casa{' '}
            <strong>{frecuencia}</strong>.
          </p>
        </div>
      </section>

      <p className="alerts__source">
        Fuente: {alerta.fuente} · Actualizado el {fecha}
      </p>

      <div className="setup__footer alerts__actions">
        <button type="button" className="btn btn--primary" onClick={onInspect}>
          <Search aria-hidden="true" /> Revisar mi casa ahora
        </button>
        <button type="button" className="btn btn--outline" onClick={onFever}>
          <Thermometer aria-hidden="true" /> ¿Alguien tiene fiebre?
        </button>
      </div>
    </div>
  )
}
