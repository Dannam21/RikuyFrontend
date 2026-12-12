import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  ImagePlus,
  Loader2,
  RefreshCw,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import MascotBubble from '../../components/MascotBubble'
import { MASCOTA } from '../../data/mascotas'
import { nombreModelo, verificarCorreccion, type ResultadoAnalisis } from '../../services/analisis'
import { prepararFoto, type FotoPreparada } from '../../utils/foto'

type VerifyStepProps = {
  fotoAntes: FotoPreparada
  ambiente: string
  onBackToPlan: () => void
  /** El ambiente quedó limpio. Recibe la foto del "después" para la galería de impacto. */
  onConfirmado: (despues: FotoPreparada | null) => void
  /** Inspección abierta en el servidor: si existe, Gemini compara el antes y el después */
  inspeccionId?: string | null
}

type Estado =
  | { tipo: 'captura' }
  | { tipo: 'analizando' }
  | { tipo: 'error' }
  | { tipo: 'listo'; resultado: ResultadoAnalisis }

export default function VerifyStep({ fotoAntes, ambiente, onBackToPlan, onConfirmado, inspeccionId }: VerifyStepProps) {
  const [despues, setDespues] = useState<FotoPreparada | null>(null)
  const [estado, setEstado] = useState<Estado>({ tipo: 'captura' })
  const [procesando, setProcesando] = useState(false)
  const [errorFoto, setErrorFoto] = useState<string | null>(null)
  const camaraRef = useRef<HTMLInputElement>(null)
  const galeriaRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    return () => {
      if (despues) URL.revokeObjectURL(despues.url)
    }
  }, [despues])

  async function onFoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorFoto(null)
    setProcesando(true)
    try {
      setDespues(await prepararFoto(file))
      setEstado({ tipo: 'captura' })
    } catch {
      setErrorFoto('No pudimos leer esa imagen. Intenta con otra foto.')
    } finally {
      setProcesando(false)
    }
  }

  async function verificar() {
    if (!despues) return
    setEstado({ tipo: 'analizando' })
    try {
      const resultado = await verificarCorreccion(fotoAntes.base64, despues.base64, ambiente, inspeccionId)
      setEstado({ tipo: 'listo', resultado })
    } catch (e) {
      console.error(e)
      setEstado({ tipo: 'error' })
    }
  }

  function otraFoto() {
    setEstado({ tipo: 'captura' })
    camaraRef.current?.click()
  }

  const inputs = (
    <>
      <input ref={camaraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFoto} />
      <input ref={galeriaRef} type="file" accept="image/*" hidden onChange={onFoto} />
    </>
  )

  // ---------- Resultado ----------
  if (estado.tipo === 'listo' && despues) {
    const { resultado } = estado
    const pendientes = resultado.hallazgos.filter((h) => h.estado === 'con_agua' || h.estado === 'destapado')
    const inciertos = resultado.hallazgos.filter((h) => h.estado === 'incierto')
    const veredicto = pendientes.length > 0 ? 'fallo' : inciertos.length > 0 ? 'incierto' : 'ok'

    return (
      <div className="insp__view">
        {inputs}
        <MascotBubble img={veredicto === 'ok' ? MASCOTA.ok : veredicto === 'fallo' ? MASCOTA.alerta : MASCOTA.duda}>
          {veredicto === 'ok'
            ? '¡Lo lograste! Tu ambiente quedó mejor.'
            : veredicto === 'fallo'
              ? 'Todavía hay algo por corregir.'
              : 'No estoy seguro con esta foto. ¿Lo revisas tú?'}
        </MascotBubble>

        <AntesDespues antes={fotoAntes} despues={despues} ambiente={ambiente} veredicto={veredicto} />

        {resultado.demo && (
          <p className="demo-note">
            <Sparkles aria-hidden="true" />
            <span>
              <strong>Modo demo:</strong> la verificación siempre sale corregida. Conecta el backend para el
              análisis real.
            </span>
          </p>
        )}

        {veredicto === 'ok' && (
          <section className="verify-card verify-card--ok" role="status">
            <ShieldCheck className="verify-card__icon" aria-hidden="true" />
            <div>
              <p className="verify-card__title">¡Corrección confirmada!</p>
              <p className="verify-card__text">
                {resultado.resumen || 'El ambiente ya no presenta recipientes con agua.'}
              </p>
            </div>
          </section>
        )}

        {veredicto === 'fallo' && (
          <section className="verify-card verify-card--fail" role="status">
            <TriangleAlert className="verify-card__icon" aria-hidden="true" />
            <div>
              <p className="verify-card__title">
                {pendientes.length === 1
                  ? 'Todavía hay 1 recipiente por corregir'
                  : `Todavía hay ${pendientes.length} recipientes por corregir`}
              </p>
              <ul className="verify-card__list">
                {pendientes.map((h) => (
                  <li key={h.id}>
                    <strong>{h.objeto}:</strong> {h.explicacion || (h.estado === 'con_agua' ? 'se ve agua.' : 'sigue destapado.')}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {veredicto === 'incierto' && (
          <section className="verify-card verify-card--unsure" role="status">
            <CircleHelp className="verify-card__icon" aria-hidden="true" />
            <div>
              <p className="verify-card__title">Revísalo a mano</p>
              <p className="verify-card__text">
                No se ven recipientes con agua, pero en la foto no se distingue bien{' '}
                {inciertos.map((h) => h.objeto.toLowerCase()).join(', ')}. Si ya lo revisaste, confírmalo.
              </p>
            </div>
          </section>
        )}

        <p className="ai-badge">
          <Sparkles aria-hidden="true" />{' '}
          {resultado.demo ? 'Resultado de ejemplo (modo demo)' : `Verificado con ${nombreModelo(resultado.modelo)}`}
        </p>

        <div className="setup__footer insp__actions">
          {veredicto === 'ok' && (
            <button type="button" className="btn btn--primary" onClick={() => onConfirmado(despues)}>
              Finalizar inspección <ArrowRight className="btn__arrow" aria-hidden="true" />
            </button>
          )}
          {veredicto === 'fallo' && (
            <>
              <button type="button" className="btn btn--outline" onClick={onBackToPlan}>
                <ClipboardList aria-hidden="true" /> Ver plan
              </button>
              <button type="button" className="btn btn--primary" onClick={otraFoto}>
                <Camera aria-hidden="true" /> Tomar otra foto
              </button>
            </>
          )}
          {veredicto === 'incierto' && (
            <>
              <button type="button" className="btn btn--outline" onClick={otraFoto}>
                <RefreshCw aria-hidden="true" /> Otra foto
              </button>
              <button type="button" className="btn btn--primary" onClick={() => onConfirmado(despues)}>
                <CheckCircle2 aria-hidden="true" /> Ya lo revisé
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  // ---------- Captura / analizando / error ----------
  const analizando = estado.tipo === 'analizando'

  return (
    <div className="insp__view">
      {inputs}
      <MascotBubble img={analizando ? MASCOTA.binoculares : MASCOTA.ok}>
        {analizando ? 'Comparando con la foto anterior…' : '¡Muy bien! Verifiquemos el resultado.'}
      </MascotBubble>

      {despues ? (
        <AntesDespues antes={fotoAntes} despues={despues} ambiente={ambiente} escaneando={analizando} />
      ) : (
        <>
          <div className="before-mini">
            <img src={fotoAntes.url} alt={`Foto anterior de ${ambiente}`} />
            <div>
              <p className="before-mini__title">Toma la foto desde el mismo lugar</p>
              <p className="before-mini__text">Así podremos comparar el antes y el después.</p>
            </div>
          </div>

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
            <span className="shot__title">{procesando ? 'Preparando foto…' : 'Toma la nueva foto'}</span>
            <span className="shot__hint">Toca aquí para abrir la cámara</span>
          </button>

          <button
            type="button"
            className="btn btn--outline"
            onClick={() => galeriaRef.current?.click()}
            disabled={procesando}
          >
            <ImagePlus aria-hidden="true" /> Subir desde la galería
          </button>
        </>
      )}

      {analizando && (
        <div className="scan-status" role="status" aria-live="polite">
          <ScanSearch className="spin-slow" aria-hidden="true" />
          <span>Revisando si quedó corregido…</span>
        </div>
      )}

      {errorFoto && (
        <p className="login__error" role="alert">
          {errorFoto}
        </p>
      )}
      {estado.tipo === 'error' && (
        <p className="login__error" role="alert">
          No pudimos verificar la foto. Revisa tu conexión e inténtalo otra vez.
        </p>
      )}

      {!analizando && (
        <div className="setup__footer insp__actions">
          {despues && (
            <button type="button" className="btn btn--outline" onClick={() => camaraRef.current?.click()}>
              <RefreshCw aria-hidden="true" /> Cambiar
            </button>
          )}
          <button type="button" className="btn btn--primary" disabled={!despues || procesando} onClick={verificar}>
            <Sparkles aria-hidden="true" /> {estado.tipo === 'error' ? 'Reintentar' : 'Verificar con IA'}
          </button>
        </div>
      )}
    </div>
  )
}

/** Fotos "Antes" y "Después" lado a lado. */
function AntesDespues({
  antes,
  despues,
  ambiente,
  veredicto,
  escaneando = false,
}: {
  antes: FotoPreparada
  despues: FotoPreparada
  ambiente: string
  veredicto?: 'ok' | 'fallo' | 'incierto'
  escaneando?: boolean
}) {
  return (
    <div className="ba">
      <figure className="ba__item">
        <img src={antes.url} alt={`${ambiente} antes`} />
        <figcaption className="ba__label">Antes</figcaption>
      </figure>
      <figure className={`ba__item ba__item--after ${veredicto ? `ba__item--${veredicto}` : ''}`}>
        <img src={despues.url} alt={`${ambiente} después`} />
        <figcaption className="ba__label ba__label--after">Después</figcaption>
        {escaneando && <span className="scan-line" aria-hidden="true" />}
        {veredicto === 'ok' && (
          <span className="ba__badge ba__badge--ok" aria-hidden="true">
            <CheckCircle2 />
          </span>
        )}
        {veredicto === 'fallo' && (
          <span className="ba__badge ba__badge--fail" aria-hidden="true">
            <TriangleAlert />
          </span>
        )}
      </figure>
    </div>
  )
}
