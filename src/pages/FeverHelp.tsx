import { useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ExternalLink,
  Hospital,
  LocateFixed,
  MessageCircle,
  Mic,
  Phone,
  ShieldAlert,
  ThermometerSun,
} from 'lucide-react'
import { LINEA_113, SIGNOS_ALARMA } from '../data/signosAlarma'
import { MASCOTA } from '../data/mascotas'
import MascotBubble from '../components/MascotBubble'
import type { Distrito } from '../types'
import './HomeSetup.css'
import './Dashboard.css'
import './FeverHelp.css'

type Coords = { lat: number; lng: number }

type FeverHelpProps = {
  distrito: Distrito
  onBack: () => void
  /** Abrir "Habla con Rikuy" */
  onVoice?: () => void
}

export default function FeverHelp({ distrito, onBack, onVoice }: FeverHelpProps) {
  const [marcados, setMarcados] = useState<string[]>([])
  const [coords, setCoords] = useState<Coords | null>(null)
  const [ubicando, setUbicando] = useState(false)
  const [errorUbicacion, setErrorUbicacion] = useState<string | null>(null)
  const mapaRef = useRef<HTMLElement>(null)

  const hayAlarma = marcados.length > 0

  function toggle(id: string) {
    setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))
  }

  function usarMiUbicacion() {
    if (!('geolocation' in navigator)) {
      setErrorUbicacion('Tu navegador no permite compartir la ubicación.')
      return
    }
    setUbicando(true)
    setErrorUbicacion(null)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setUbicando(false)
      },
      () => {
        setErrorUbicacion('No pudimos obtener tu ubicación. Te mostramos tu distrito.')
        setUbicando(false)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  function irAlMapa() {
    mapaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Mapa: con ubicación exacta si la familia la comparte; si no, por distrito.
  const lugar = `${distrito.nombre}, ${distrito.provincia}, ${distrito.departamento}, Perú`
  const mapaSrc = coords
    ? `https://www.google.com/maps?q=establecimiento+de+salud&ll=${coords.lat},${coords.lng}&z=15&output=embed`
    : `https://www.google.com/maps?q=${encodeURIComponent(`establecimiento de salud, ${lugar}`)}&z=14&output=embed`
  const mapaLink = coords
    ? `https://www.google.com/maps/search/establecimiento+de+salud/@${coords.lat},${coords.lng},15z`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`establecimiento de salud, ${lugar}`)}`

  return (
    <main className="dash fever">
      <div className="dash__wrap">
        <header className="setup__header fever__header">
          <button type="button" className="back-btn back-btn--inline" onClick={onBack} aria-label="Volver al inicio">
            <ChevronLeft aria-hidden="true" />
          </button>
          <h1 className="setup__title">¿Alguien tiene fiebre?</h1>
          <span className="setup__header-spacer" />
        </header>

        {/* Mascota: cambia a la de sirena cuando se marca un signo de alarma */}
        <MascotBubble img={hayAlarma ? MASCOTA.alerta : MASCOTA.duda} className="fever__mascot">
          {hayAlarma ? (
            <>
              <strong>¡Es un signo de alarma!</strong> Ve hoy mismo al establecimiento de salud.
            </>
          ) : (
            'Podría ser dengue. Revisemos juntos si hay signos de alarma.'
          )}
        </MascotBubble>

        {/* Mensaje principal */}
        <section className="fever-banner" role="note">
          <ShieldAlert className="fever-banner__icon" aria-hidden="true" />
          <div>
            <p className="fever-banner__title">No te automediques.</p>
            <p className="fever-banner__text">
              Acude al establecimiento de salud para que un profesional evalúe a la persona.
            </p>
          </div>
        </section>

        <div className="fever__grid">
          <div className="dash__col">
            {/* Aviso: fase crítica */}
            <section className="mini-card fever-watch">
              <span className="fever-watch__icon">
                <ThermometerSun aria-hidden="true" />
              </span>
              <p>
                <strong>Ojo cuando baja la fiebre.</strong> Los signos de alarma pueden aparecer en
                las horas siguientes, aunque la persona parezca estar mejor.
              </p>
            </section>

            {/* Lista de signos */}
            <section className="dash__section" aria-labelledby="signos-title">
              <div className="dash__section-head">
                <h2 id="signos-title">¿Tiene alguno de estos signos?</h2>
              </div>
              <p className="fever__hint">Toca los que veas en la persona con fiebre.</p>

              <ul className="signs">
                {SIGNOS_ALARMA.map(({ id, titulo, explicacion, icon: Icon }) => {
                  const on = marcados.includes(id)
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        className={`sign ${on ? 'sign--on' : ''}`}
                        aria-pressed={on}
                        onClick={() => toggle(id)}
                      >
                        <span className="sign__icon">
                          <Icon aria-hidden="true" />
                        </span>
                        <span className="sign__body">
                          <span className="sign__title">{titulo}</span>
                          <span className="sign__text">{explicacion}</span>
                        </span>
                        <span className="sign__check" aria-hidden="true">
                          {on && <Check />}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>

              {/* Resultado */}
              <div className={`verdict ${hayAlarma ? 'verdict--alarm' : 'verdict--calm'}`} role="status" aria-live="polite">
                {hayAlarma ? (
                  <>
                    <p className="verdict__title">
                      <AlertTriangle aria-hidden="true" /> Acude de inmediato al establecimiento de salud
                    </p>
                    <p className="verdict__text">
                      {marcados.length === 1 ? 'Marcaste un signo de alarma.' : `Marcaste ${marcados.length} signos de alarma.`}{' '}
                      No esperes a que pase: ve ahora mismo.
                    </p>
                    <button type="button" className="btn btn--danger" onClick={irAlMapa}>
                      <Hospital aria-hidden="true" /> Ver dónde acudir
                    </button>
                  </>
                ) : (
                  <>
                    <p className="verdict__title">
                      <Hospital aria-hidden="true" /> Igual, acude a que la evalúen
                    </p>
                    <p className="verdict__text">
                      Con fiebre, lo recomendable es ir al establecimiento de salud. Sigue vigilando
                      estos signos, sobre todo cuando baje la fiebre.
                    </p>
                  </>
                )}
              </div>
            </section>
          </div>

          <aside className="dash__col dash__col--side">
            {/* Mapa */}
            <section className="dash__section fever-map" aria-labelledby="mapa-title" ref={mapaRef}>
              <div className="dash__section-head">
                <h2 id="mapa-title">Establecimientos de salud cerca</h2>
              </div>
              <p className="fever__hint">
                {coords ? 'Cerca de tu ubicación actual.' : `En ${distrito.nombre}, ${distrito.departamento}.`}
              </p>

              <div className="fever-map__frame">
                <iframe
                  title="Mapa de establecimientos de salud cercanos"
                  src={mapaSrc}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>

              {errorUbicacion && <p className="fever-map__error">{errorUbicacion}</p>}

              <div className="fever-map__actions">
                {!coords && (
                  <button type="button" className="btn btn--outline" onClick={usarMiUbicacion} disabled={ubicando}>
                    <LocateFixed aria-hidden="true" /> {ubicando ? 'Buscando…' : 'Usar mi ubicación'}
                  </button>
                )}
                <a className="btn btn--primary" href={mapaLink} target="_blank" rel="noreferrer">
                  Cómo llegar <ExternalLink aria-hidden="true" />
                </a>
              </div>
            </section>

            {/* Línea 113 */}
            <section className="mini-card line113">
              <p className="line113__title">¿Tienes dudas? Llama gratis</p>
              <p className="line113__text">
                Línea 113 Salud del Minsa, opción 1. Atiende las 24 horas, todos los días. También por WhatsApp al {LINEA_113.whatsappVisible}.
              </p>
              <div className="line113__actions">
                <a className="btn btn--primary" href={`tel:${LINEA_113.telefono}`}>
                  <Phone aria-hidden="true" /> Llamar al 113
                </a>
                <a
                  className="btn btn--outline"
                  href={`https://wa.me/${LINEA_113.whatsapp}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle aria-hidden="true" /> WhatsApp
                </a>
              </div>
            </section>

            {onVoice && (
              <button type="button" className="link fever__voz" onClick={onVoice}>
                <Mic aria-hidden="true" /> ¿Tienes otra duda? Habla con Rikuy
              </button>
            )}

            <p className="fever__source">
              Rikuy no reemplaza la evaluación de un profesional de salud. Signos de alarma según el
              Ministerio de Salud del Perú.
            </p>
          </aside>
        </div>
      </div>
    </main>
  )
}
