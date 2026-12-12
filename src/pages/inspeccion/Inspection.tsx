import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowRight,
  Bug,
  Camera,
  Check,
  ChevronLeft,
  ImagePlus,
  Lightbulb,
  Loader2,
  Droplets,
  Flame,
  House,
  RefreshCw,
  ScanEye,
  Sparkles,
} from 'lucide-react'
import DotStepper from '../../components/DotStepper'
import MascotBubble from '../../components/MascotBubble'
import { AMBIENTE_POR_ID, type IconType } from '../../data/ambientes'
import { ZONAS_INUNDACION } from '../../data/inundacion'
import type { ModoInspeccion } from '../../data/acciones'
import { MASCOTA } from '../../data/mascotas'
import { fotogramaDeVideo, prepararFoto, type FotoPreparada } from '../../utils/foto'
import type { ResultadoAnalisis } from '../../services/analisis'
import AnalysisStep from './AnalysisStep'
import ActionPlanStep from './ActionPlanStep'
import VerifyStep from './VerifyStep'
import { marcarConHallazgos, marcarLimpio } from '../../utils/progreso'
import { leerImpacto, registrarCorreccion } from '../../utils/impacto'
import { useAtrasInterno } from '../../utils/navegacion'
import { useInspeccionServidor } from '../../hooks/useInspeccionServidor'
import ConfirmDialog from '../../components/ConfirmDialog'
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

type Vista = 'elegir' | 'foto' | 'analisis' | 'plan' | 'verificacion' | 'fin'

/** Un lugar a revisar: un ambiente de la casa o una zona después de la inundación. */
type Zona = { id: string; nombre: string; pista: string; icon: IconType }

type InspectionProps = {
  hogar: Hogar
  progreso: Progreso
  /** "casa": revisión normal de ambientes. "inundacion": después de lluvias fuertes. */
  modo?: ModoInspeccion
  ambienteInicial?: AmbienteId
  /** Guarda el progreso actualizado (estado de ambientes, última revisión, racha) */
  onProgreso: (p: Progreso) => void
  onExit: () => void
  /** Abre el escaneo en vivo para este ambiente */
  onLive?: (ambiente: AmbienteId) => void
}

export default function Inspection({
  hogar,
  progreso,
  modo = 'casa',
  ambienteInicial,
  onProgreso,
  onExit,
  onLive,
}: InspectionProps) {
  const esInundacion = modo === 'inundacion'
  const zonas: Zona[] = esInundacion ? ZONAS_INUNDACION : hogar.ambientes.map((id) => AMBIENTE_POR_ID[id])
  const primerPendiente = hogar.ambientes.find((id) => progreso.estados[id] !== 'limpio')
  const [ambiente, setAmbiente] = useState<string>(
    esInundacion ? zonas[0].id : (ambienteInicial ?? primerPendiente ?? hogar.ambientes[0]),
  )
  /** En modo inundación: zonas ya revisadas en esta sesión */
  const [zonasListas, setZonasListas] = useState<string[]>([])
  const [vista, setVista] = useState<Vista>('elegir')
  const [foto, setFoto] = useState<FotoPreparada | null>(null)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultado, setResultado] = useState<ResultadoAnalisis | null>(null)
  const [hechas, setHechas] = useState<string[]>([])
  /** Aviso cuando la inspección no se pudo registrar en el servidor */
  const [avisoServidor, setAvisoServidor] = useState<string | null>(null)
  const servidor = useInspeccionServidor()

  const camaraRef = useRef<HTMLInputElement>(null)
  const galeriaRef = useRef<HTMLInputElement>(null)

  // Liberar la URL de la foto anterior cuando cambia o al salir
  useEffect(() => {
    return () => {
      if (foto) URL.revokeObjectURL(foto.url)
    }
  }, [foto])

  const amb = zonas.find((z) => z.id === ambiente) ?? zonas[0]
  const paso = vista === 'fin' || vista === 'verificacion' ? 3 : vista === 'plan' ? 2 : vista === 'analisis' ? 1 : 0

  function volver() {
    setError(null)
    if (vista === 'fin') onExit()
    else if (vista === 'verificacion') setVista('plan')
    else if (vista === 'plan') setVista('analisis')
    else if (vista === 'analisis') setVista('foto')
    else if (vista === 'foto') setVista('elegir')
    else onExit()
  }

  // Botón atrás del celular: retrocede un paso del ciclo; al inicio o al final deja salir
  useAtrasInterno(() => {
    if (vista === 'elegir' || vista === 'fin') return false
    volver()
    return true
  })

  async function onFoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // permite volver a elegir el mismo archivo
    if (!file) return
    setError(null)
    setProcesando(true)
    const esVideo = file.type.startsWith('video/')
    try {
      // De un video se toma un fotograma: el análisis trabaja con fotos
      setFoto(await prepararFoto(esVideo ? await fotogramaDeVideo(file) : file))
      setResultado(null) // foto nueva: hay que analizarla de nuevo
      setHechas([])
    } catch {
      setError(
        esVideo
          ? 'No pudimos leer ese video. Intenta con otro o sube una foto.'
          : 'No pudimos leer esa imagen. Intenta con otra foto.',
      )
    } finally {
      setProcesando(false)
    }
  }

  function cambiarAmbiente(id: string) {
    if (id !== ambiente) {
      servidor.reiniciar()
      setFoto(null)
      setResultado(null)
      setHechas([])
    }
    setAmbiente(id)
  }

  /** Corrección verificada: suma al impacto y guarda el antes/después */
  async function registrarImpacto(despues: FotoPreparada | null) {
    const hallazgos = resultado?.hallazgos ?? []
    if (hallazgos.length === 0) return
    const ciertos = hallazgos.filter((h) => h.estado !== 'incierto')
    const corregidos = ciertos.length ? ciertos : hallazgos
    try {
      await registrarCorreccion({
        lugar: amb.nombre,
        ambiente: esInundacion ? undefined : (ambiente as AmbienteId),
        modo,
        criaderos: corregidos.length,
        objetos: corregidos.map((h) => h.objeto),
        antes: foto ?? undefined,
        despues: despues ?? undefined,
      })
    } catch {
      /* si falla el guardado, la inspección igual termina */
    }
  }

  /** Verificación aprobada: registra el impacto y cierra el ambiente */
  async function terminarCorregido(despues: FotoPreparada | null) {
    setProcesando(true)
    await registrarImpacto(despues)
    setProcesando(false)
    terminarLimpio()
  }

  /** El ambiente quedó limpio: guarda el progreso y muestra el cierre */
  function terminarLimpio() {
    if (esInundacion) setZonasListas((z) => (z.includes(ambiente) ? z : [...z, ambiente]))
    else onProgreso(marcarLimpio(progreso, ambiente as AmbienteId))
    servidor.terminar('clean')
    setVista('fin')
  }

  /** "Lo haré después": guarda los hallazgos como pendientes y vuelve al inicio */
  function dejarPendiente() {
    const cantidad =
      resultado?.hallazgos.filter((h) => h.estado !== 'incierto').length || resultado?.hallazgos.length || 1
    if (!esInundacion) onProgreso(marcarConHallazgos(progreso, ambiente as AmbienteId, cantidad))
    servidor.terminar('pending_actions')
    onExit()
  }

  /**
   * "Analizar con IA": con cuenta real, primero se pide la autorización y se registra
   * la inspección en el servidor. Si el servidor falla, se sigue en el dispositivo.
   */
  async function analizar() {
    setError(null)
    setAvisoServidor(null)
    if (servidor.activo) {
      setProcesando(true)
      const r = await servidor.preparar(esInundacion ? null : (ambiente as AmbienteId))
      setProcesando(false)
      if (r.tipo === 'rechazado') {
        setError('Sin tu autorización no podemos analizar la foto con IA. Puedes autorizarlo cuando quieras.')
        return
      }
      if (r.tipo === 'sin-servidor') {
        setAvisoServidor(`No pudimos registrar la inspección en el servidor (${r.mensaje}). Seguimos en tu dispositivo.`)
      }
    }
    setVista('analisis')
  }

  /** Empieza de nuevo con otro ambiente */
  function revisarOtro(id: string) {
    servidor.reiniciar()
    setFoto(null)
    setResultado(null)
    setHechas([])
    setAmbiente(id)
    setVista('foto')
  }

  const titulo =
    vista === 'fin'
      ? esInundacion
        ? 'Revisión completada'
        : 'Inspección completada'
      : vista === 'verificacion'
      ? 'Verificación'
      : vista === 'plan'
        ? 'Plan de acción'
        : vista === 'analisis'
          ? 'Análisis con IA'
          : esInundacion
            ? 'Casa inundada'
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

        {avisoServidor && (
          <p className="insp__aviso" role="status">
            {avisoServidor}
          </p>
        )}

        {/* ---------- 1a. Elegir ambiente ---------- */}
        {vista === 'elegir' && (
          <div key="elegir" className="insp__view">
            <section className={`insp-intro ${esInundacion ? 'insp-intro--rain' : ''}`}>
              <div className="insp-intro__text">
                {esInundacion ? (
                  <>
                    <h2 className="insp-intro__title">
                      Después de la lluvia <span className="login__title-pill">sin agua estancada</span>
                    </h2>
                    <p className="insp-intro__sub">
                      El agua que queda en pisos, techos y desagües puede volverse criadero en pocos días.
                      Revisemos zona por zona.
                    </p>
                  </>
                ) : (
                  <>
                    <h2 className="insp-intro__title">
                      Revisa tu casa <span className="login__title-pill">paso a paso</span>
                    </h2>
                    <p className="insp-intro__sub">
                      Te guiaré por los ambientes de tu casa donde puede criarse el zancudo.
                    </p>
                  </>
                )}
              </div>
              <img
                className="insp-intro__mascot"
                src={esInundacion ? MASCOTA.alerta : MASCOTA.lupa}
                alt=""
                aria-hidden="true"
              />
            </section>

            <p className="insp__label" id="amb-label">
              {esInundacion ? '¿Qué zona quieres revisar?' : '¿Qué ambiente quieres revisar?'}
            </p>
            <ul className="amb-list" role="radiogroup" aria-labelledby="amb-label">
              {zonas.map((a) => {
                const id = a.id
                const Icon = a.icon
                const on = id === ambiente
                const estado: EstadoAmbiente = esInundacion
                  ? zonasListas.includes(id)
                    ? 'limpio'
                    : 'pendiente'
                  : (progreso.estados[id as AmbienteId] ?? 'pendiente')
                const chip = esInundacion && estado === 'limpio' ? 'Revisado' : ESTADO_CHIP[estado]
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
            <MascotBubble img={esInundacion ? MASCOTA.binoculares : MASCOTA.lupa}>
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
            <input ref={galeriaRef} type="file" accept="image/*,video/*" hidden onChange={onFoto} />

            {!foto ? (
              procesando ? (
                <div className="shot shot--empty" role="status">
                  <span className="shot__corners" aria-hidden="true" />
                  <Loader2 className="shot__icon spin" aria-hidden="true" />
                  <span className="shot__title">Preparando tu imagen…</span>
                </div>
              ) : (
                <div className="modos" role="group" aria-label={`¿Cómo quieres revisar tu ${amb.nombre.toLowerCase()}?`}>
                  <button type="button" className="modo" onClick={() => camaraRef.current?.click()}>
                    <Camera className="modo__icon" aria-hidden="true" />
                    <span className="modo__text">
                      <span className="modo__title">Tomar foto</span>
                      <span className="modo__hint">Abre la cámara y fotografía la zona</span>
                    </span>
                  </button>

                  {onLive && !esInundacion && (
                    <button
                      type="button"
                      className="modo modo--live"
                      onClick={() => onLive(ambiente as AmbienteId)}
                    >
                      <ScanEye className="modo__icon" aria-hidden="true" />
                      <span className="modo__text">
                        <span className="modo__title">
                          En vivo con Rikuy <span className="modo__badge">IA</span>
                        </span>
                        <span className="modo__hint">Recorre con la cámara y Rikuy captura los criaderos por ti</span>
                      </span>
                    </button>
                  )}

                  <button type="button" className="modo" onClick={() => galeriaRef.current?.click()}>
                    <ImagePlus className="modo__icon" aria-hidden="true" />
                    <span className="modo__text">
                      <span className="modo__title">Subir fotos o videos</span>
                      <span className="modo__hint">Elige algo que ya tengas en tu galería</span>
                    </span>
                  </button>
                </div>
              )
            ) : (
              <figure className="shot shot--photo">
                <img src={foto.url} alt={`Foto de ${amb.nombre}`} />
                <span className="shot__corners" aria-hidden="true" />
                <button type="button" className="shot__retake" onClick={() => setFoto(null)}>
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
                <section className="tips" aria-labelledby="tips-title">
                  <p className="tips__title" id="tips-title">
                    <Lightbulb aria-hidden="true" /> Para una buena foto
                  </p>
                  {esInundacion ? (
                    <ul>
                      <li>Toma la foto de día, cuando ya no esté lloviendo.</li>
                      <li>Abre el encuadre para que se vea todo el piso o el techo.</li>
                      <li>No te acerques a cables ni zonas inestables.</li>
                    </ul>
                  ) : (
                    <ul>
                      <li>Busca buena luz, de día si se puede.</li>
                      <li>Acércate para que se vea dentro de los recipientes.</li>
                      <li>Si hay varias zonas, empieza por la que tenga más cosas.</li>
                    </ul>
                  )}
                </section>
              </>
            )}

            <div className="setup__footer">
              <button
                type="button"
                className="btn btn--primary"
                disabled={!foto || procesando}
                onClick={analizar}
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
            onClean={terminarLimpio}
            contexto={esInundacion ? 'inundacion' : 'inspeccion'}
            inspeccionId={servidor.idActual()}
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
            onLater={dejarPendiente}
            modo={modo}
          />
        )}

        {/* ---------- 4. Verificación ---------- */}
        {vista === 'verificacion' && foto && (
          <VerifyStep
            fotoAntes={foto}
            ambiente={amb.nombre}
            onBackToPlan={() => setVista('plan')}
            onConfirmado={terminarCorregido}
            inspeccionId={servidor.idActual()}
          />
        )}

        {/* ---------- Cierre ---------- */}
        {vista === 'fin' && esInundacion && (
          <FinInundacion
            zona={amb.nombre}
            listas={zonasListas.length}
            siguiente={zonas.find((z) => !zonasListas.includes(z.id))}
            total={zonas.length}
            onOtro={revisarOtro}
            onInicio={onExit}
          />
        )}
        {vista === 'fin' && !esInundacion && (
          <FinInspeccion
            hogar={hogar}
            progreso={progreso}
            ambiente={ambiente as AmbienteId}
            onOtro={revisarOtro}
            onInicio={onExit}
          />
        )}
      </div>
      <ConfirmDialog
        open={!!servidor.pedido}
        titulo="¿Autorizas el análisis de tus fotos?"
        confirmar="Sí, autorizo"
        cancelar="Ahora no"
        onConfirm={() => servidor.pedido?.responder(true)}
        onCancel={() => servidor.pedido?.responder(false)}
      >
        <p>
          Rikuy analiza la foto con inteligencia artificial <b>solo para encontrar recipientes</b> que puedan criar
          zancudos y darte un plan de acción.
        </p>
        <ul className="insp-consent">
          <li>La foto se procesa de forma temporal y <b>no se guarda en el servidor</b>.</li>
          <li>Fotografía objetos: evita personas, rostros y documentos.</li>
          <li>Puedes retirar tu autorización cuando quieras en Mi perfil.</li>
        </ul>
        <p className="insp-consent__version">Aviso de privacidad, versión {servidor.pedido?.version}</p>
      </ConfirmDialog>
    </main>
  )
}

/** Pantalla final: ambiente limpio, avance de la casa y racha. */
function FinInspeccion({
  hogar,
  progreso,
  ambiente,
  onOtro,
  onInicio,
}: {
  hogar: Hogar
  progreso: Progreso
  ambiente: AmbienteId
  onOtro: (id: AmbienteId) => void
  onInicio: () => void
}) {
  const total = hogar.ambientes.length
  const limpios = hogar.ambientes.filter((id) => progreso.estados[id] === 'limpio').length
  const siguiente = hogar.ambientes.find((id) => progreso.estados[id] !== 'limpio')
  const todaLaCasa = limpios === total
  const nombre = AMBIENTE_POR_ID[ambiente].nombre
  const [criaderos] = useState(() => leerImpacto().criaderos)

  return (
    <div key="fin" className="insp__view done">
      <img className="done__mascot" src={MASCOTA.megafono} alt="" aria-hidden="true" />
      <h2 className="done__title">{todaLaCasa ? '¡Toda tu casa está limpia!' : `¡${nombre} sin criaderos!`}</h2>
      <p className="done__text">
        {todaLaCasa
          ? 'Revisaste todos los ambientes. Vuelve a revisar en unos días: el agua se acumula rápido.'
          : 'Muy bien. Sigue con los demás ambientes para proteger a toda tu familia.'}
      </p>

      <div className={`done__stats ${criaderos > 0 ? 'done__stats--tres' : ''}`}>
        {criaderos > 0 && (
          <div className="done__stat done__stat--bug">
            <Bug aria-hidden="true" />
            <strong>{criaderos}</strong>
            <span>{criaderos === 1 ? 'criadero eliminado' : 'criaderos eliminados'}</span>
          </div>
        )}
        <div className="done__stat">
          <House aria-hidden="true" />
          <strong>
            {limpios} de {total}
          </strong>
          <span>ambientes limpios</span>
        </div>
        <div className="done__stat done__stat--fire">
          <Flame aria-hidden="true" />
          <strong>
            {progreso.racha} {progreso.racha === 1 ? 'semana' : 'semanas'}
          </strong>
          <span>de racha</span>
        </div>
      </div>

      <div className="setup__footer insp__actions done__actions">
        {siguiente && (
          <button type="button" className="btn btn--outline" onClick={onInicio}>
            Ir al inicio
          </button>
        )}
        {siguiente ? (
          <button type="button" className="btn btn--primary" onClick={() => onOtro(siguiente)}>
            Revisar {AMBIENTE_POR_ID[siguiente].nombre.toLowerCase()}
            <ArrowRight className="btn__arrow" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={onInicio}>
            Volver al inicio <ArrowRight className="btn__arrow" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}

/** Pantalla final del modo casa inundada. */
function FinInundacion({
  zona,
  listas,
  total,
  siguiente,
  onOtro,
  onInicio,
}: {
  zona: string
  listas: number
  total: number
  siguiente?: Zona
  onOtro: (id: string) => void
  onInicio: () => void
}) {
  return (
    <div key="fin-inundacion" className="insp__view done">
      <img className="done__mascot" src={MASCOTA.megafono} alt="" aria-hidden="true" />
      <h2 className="done__title">{siguiente ? `¡${zona}: sin agua estancada!` : '¡Revisaste todas las zonas!'}</h2>
      <p className="done__text">
        {siguiente
          ? 'Sigue con las demás zonas. El agua de lluvia se acumula en lugares que no esperas.'
          : 'Vuelve a revisar en los próximos días: después de llover, el agua puede acumularse otra vez.'}
      </p>

      <div className="done__stats done__stats--single">
        <div className="done__stat">
          <Droplets aria-hidden="true" />
          <strong>
            {listas} de {total}
          </strong>
          <span>zonas revisadas</span>
        </div>
      </div>

      <div className="setup__footer insp__actions done__actions">
        {siguiente && (
          <button type="button" className="btn btn--outline" onClick={onInicio}>
            Ir al inicio
          </button>
        )}
        {siguiente ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onOtro(siguiente.id)}
            aria-label={`Siguiente zona: ${siguiente.nombre}`}
          >
            Siguiente zona
            <ArrowRight className="btn__arrow" aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="btn btn--primary" onClick={onInicio}>
            Volver al inicio <ArrowRight className="btn__arrow" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
