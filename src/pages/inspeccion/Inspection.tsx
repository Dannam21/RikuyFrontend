import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ImagePlus,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import DotStepper from '../../components/DotStepper'
import MascotBubble from '../../components/MascotBubble'
import { AMBIENTE_POR_ID } from '../../data/ambientes'
import { MASCOTA } from '../../data/mascotas'
import { prepararFoto, type FotoPreparada } from '../../utils/foto'
import type { ResultadoAnalisis } from '../../services/analisis'
import AnalysisStep from './AnalysisStep'
import ActionPlanStep from './ActionPlanStep'
import type { AmbienteId, EstadoAmbiente, Hogar, Progreso } from '../../types'
import '../HomeSetup.css'
import '../Dashboard.css'
import './Inspection.css'

/** Los 4 pasos del ciclo (como en el diseño). */
const PASOS = ['Inspección guiada', 'Análisis con IA', 'Plan de acción', 'Verificación']

const ESTADO_CHIP: Record<EstadoAmbiente, string | null> = {
  pendiente: null,
  hallazgos: 'Por corregir',
  limpio: 'Limpio',
}

type Vista = 'elegir' | 'foto' | 'analisis' | 'plan' | 'verificacion'

type InspectionProps = {
  hogar: Hogar
  progreso: Progreso
  ambienteInicial?: AmbienteId
  onExit: () => void
}

export default function Inspection({ hogar, progreso, ambienteInicial, onExit }: InspectionProps) {
  const primerPendiente = hogar.ambientes.find((id) => progreso.estados[id] !== 'limpio')
  const [ambiente, setAmbiente] = useState<AmbienteId>(
    ambienteInicial ?? primerPendiente ?? hogar.ambientes[0],
  )
  const [vista, setVista] = useState<Vista>('elegir')
  const [foto, setFoto] = useState<FotoPreparada | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoAnalisis | null>(null)
  const [hechas, setHechas] = useState<string[]>([])

  const camaraRef = useRef<HTMLInputElement>(null)
  const galeriaRef = useRef<HTMLInputElement>(null)

  // Liberar la URL de la foto anterior cuando cambia o al salir
  useEffect(() => {
    return () => {
      if (foto) URL.revokeObjectURL(foto.url)
    }
  }, [foto])

  const amb = AMBIENTE_POR_ID[ambiente]
  const paso = vista === 'verificacion' ? 3 : vista === 'plan' ? 2 : vista === 'analisis' ? 1 : 0

  function volver() {
    setError(null)
    if (vista === 'verificacion') setVista('plan')
    else if (vista === 'plan') setVista('analisis')
    else if (vista === 'analisis') setVista('foto')
    else if (vista === 'foto') setVista('elegir')
    else onExit()
  }

  async function onFoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir el mismo archivo
    if (!file) return
    setError(null)
    setProcesando(true)
    try {
      setFoto(await prepararFoto(file))
      setResultado(null) // foto nueva: hay que analizarla de nuevo
      setHechas([])
    } catch {
      setError('No pudimos leer esa imagen. Intenta con otra foto.')
    } finally {
      setProcesando(false)
    }
  }

  function cambiarAmbiente(id: AmbienteId) {
    if (id !== ambiente) {
      setFoto(null)
      setResultado(null)
      setHechas([])
    }
    setAmbiente(id)
  }

  const titulo =
    vista === 'verificacion'
      ? 'Verificación'
      : vista === 'plan'
        ? 'Plan de acción'
        : vista === 'analisis'
          ? 'Análisis con IA'
          : 'Inspección guiada'

  return (
    <main className="dash insp">
      <div className="insp__wrap">
        <header className="setup__header">
          <button type="button" className="back-btn back-btn--inline" onClick={volver} aria-label="Volver">
            <ChevronLeft aria-hidden="true" />
          </button>
          <h1 className="setup__title">{titulo}</h1>
          <span className="setup__header-spacer" />
        </header>

        <DotStepper labels={PASOS} current={paso} />

        {/* ---------- 1a. Elegir ambiente ---------- */}
        {vista === 'elegir' && (
          <div key="elegir" className="insp__view">
            <section className="insp-intro">
              <div className="insp-intro__text">
                <h2 className="insp-intro__title">
                  Revisa tu casa <span className="login__title-pill">paso a paso</span>
                </h2>
                <p className="insp-intro__sub">
                  Te guiaré por los ambientes de tu casa donde puede criarse el zancudo.
                </p>
              </div>
              <img className="insp-intro__mascot" src={MASCOTA.lupa} alt="" aria-hidden="true" />
            </section>

            <p className="insp__label" id="amb-label">
              ¿Qué ambiente quieres revisar?
            </p>
            <ul className="amb-list" role="radiogroup" aria-labelledby="amb-label">
              {hogar.ambientes.map((id) => {
                const a = AMBIENTE_POR_ID[id]
                const Icon = a.icon
                const on = id === ambiente
                const estado = progreso.estados[id] ?? 'pendiente'
                const chip = ESTADO_CHIP[estado]
                return (
                  <li key={id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className={`amb ${on ? 'amb--on' : ''}`}
                      onClick={() => cambiarAmbiente(id)}
                    >
                      <span className="amb__icon">
                        <Icon aria-hidden="true" />
                      </span>
                      <span className="amb__body">
                        <span className="amb__name">{a.nombre}</span>
                        {chip && <span className={`amb__chip amb__chip--${estado}`}>{chip}</span>}
                      </span>
                      <span className="amb__check" aria-hidden="true">
                        {on && <Check />}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="setup__footer">
              <button type="button" className="btn btn--primary" onClick={() => setVista('foto')}>
                Continuar <ArrowRight className="btn__arrow" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* ---------- 1b. Tomar la foto ---------- */}
        {vista === 'foto' && (
          <div key="foto" className="insp__view">
            <MascotBubble img={MASCOTA.lupa}>
              Revisando: <strong>{amb.nombre}</strong>. Fotografía {amb.pista.toLowerCase()}.
            </MascotBubble>

            {/* Entradas ocultas: cámara (celular) y galería */}
            <input
              ref={camaraRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={onFoto}
            />
            <input ref={galeriaRef} type="file" accept="image/*" hidden onChange={onFoto} />

            {!foto ? (
              <button
                type="button"
                className="shot shot--empty"
                onClick={() => camaraRef.current?.click()}
                disabled={procesando}
              >
                <span className="shot__corners" aria-hidden="true" />
                {procesando ? (
                  <Loader2 className="shot__icon spin" aria-hidden="true" />
                ) : (
                  <Camera className="shot__icon" aria-hidden="true" />
                )}
                <span className="shot__title">
                  {procesando ? 'Preparando foto…' : `Toma una foto de tu ${amb.nombre.toLowerCase()}`}
                </span>
                <span className="shot__hint">Toca aquí para abrir la cámara</span>
              </button>
            ) : (
              <figure className="shot shot--photo">
                <img src={foto.url} alt={`Foto de ${amb.nombre}`} />
                <span className="shot__corners" aria-hidden="true" />
                <button
                  type="button"
                  className="shot__retake"
                  onClick={() => camaraRef.current?.click()}
                >
                  <RefreshCw aria-hidden="true" /> Cambiar foto
                </button>
              </figure>
            )}

            {error && (
              <p className="login__error" role="alert">
                {error}
              </p>
            )}

            {!foto && (
              <>
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => galeriaRef.current?.click()}
                  disabled={procesando}
                >
                  <ImagePlus aria-hidden="true" /> Subir desde la galería
                </button>

                <section className="tips" aria-labelledby="tips-title">
                  <p className="tips__title" id="tips-title">
                    <Lightbulb aria-hidden="true" /> Para una buena foto
                  </p>
                  <ul>
                    <li>Busca buena luz, de día si se puede.</li>
                    <li>Acércate para que se vea dentro de los recipientes.</li>
                    <li>Si hay varias zonas, empieza por la que tenga más cosas.</li>
                  </ul>
                </section>
              </>
            )}

            <div className="setup__footer">
              <button
                type="button"
                className="btn btn--primary"
                disabled={!foto || procesando}
                onClick={() => setVista('analisis')}
              >
                <Sparkles aria-hidden="true" /> Analizar con IA
              </button>
            </div>
          </div>
        )}

        {/* ---------- 2. Análisis con IA ---------- */}
        {vista === 'analisis' && foto && (
          <AnalysisStep
            key={foto.url}
            foto={foto}
            ambiente={amb.nombre}
            previo={resultado}
            onResult={setResultado}
            onRetakePhoto={() => setVista('foto')}
            onOtherRoom={() => {
              setFoto(null)
              setResultado(null)
              setVista('elegir')
            }}
            onNext={(r) => {
              setResultado(r)
              setVista('plan')
            }}
          />
        )}

        {/* ---------- 3. Plan de acción ---------- */}
        {vista === 'plan' && resultado && (
          <ActionPlanStep
            resultado={resultado}
            ambiente={amb.nombre}
            hechas={hechas}
            onChange={setHechas}
            onDone={() => setVista('verificacion')}
          />
        )}

        {/* ---------- 4. Verificación (siguiente versión) ---------- */}
        {vista === 'verificacion' && (
          <div key="verificacion" className="insp__view">
            <MascotBubble img={MASCOTA.ok}>¡Muy bien! Verifiquemos el resultado.</MascotBubble>
            <div className="insp-soon" role="status">
              <AlertTriangle aria-hidden="true" />
              <p>
                <strong>Próxima versión:</strong> aquí tomarás una nueva foto y la IA confirmará si el
                problema se corrigió.
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
