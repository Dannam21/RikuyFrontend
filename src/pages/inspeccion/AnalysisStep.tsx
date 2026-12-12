import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, CircleHelp, Droplets, RefreshCw, ScanSearch, ShieldCheck, Sparkles } from 'lucide-react'
import ConfirmDialog from '../../components/ConfirmDialog'
import MascotBubble from '../../components/MascotBubble'
import { MASCOTA } from '../../data/mascotas'
import {
  analizarFoto,
  nombreModelo,
  type EstadoHallazgo,
  type Hallazgo,
  type Contexto,
  type ResultadoAnalisis,
} from '../../services/analisis'
import type { FotoPreparada } from '../../utils/foto'
import { mensajeDeError } from '../../utils/errores'

const ESTADO: Record<EstadoHallazgo, { label: string; icon: typeof Droplets }> = {
  con_agua: { label: 'Con agua visible', icon: Droplets },
  destapado: { label: 'Destapado', icon: AlertTriangle },
  incierto: { label: 'No se puede determinar', icon: CircleHelp },
}

const PASOS_CARGA = ['Buscando recipientes…', 'Revisando si tienen agua…', 'Preparando recomendaciones…']

type AnalysisStepProps = {
  foto: FotoPreparada
  ambiente: string
  onRetakePhoto: () => void
  onNext: (resultado: ResultadoAnalisis) => void
  /** No hay hallazgos: marcar el ambiente como limpio */
  onClean: () => void
  /** Si ya se analizó esta foto, se muestra sin volver a llamar al modelo */
  previo?: ResultadoAnalisis | null
  /** Se llama cuando termina el análisis (para guardarlo) */
  onResult?: (resultado: ResultadoAnalisis) => void
  contexto?: Contexto
  /** Inspección abierta en el servidor: si existe, la foto la analiza Gemini en el backend */
  inspeccionId?: string | null
}

type Estado =
  | { tipo: 'cargando' }
  | { tipo: 'error'; mensaje: string }
  | { tipo: 'listo'; resultado: ResultadoAnalisis }

export default function AnalysisStep({ foto, ambiente, onRetakePhoto, onNext, onClean, previo, onResult, contexto = 'inspeccion', inspeccionId }: AnalysisStepProps) {
  const [estado, setEstado] = useState<Estado>(previo ? { tipo: 'listo', resultado: previo } : { tipo: 'cargando' })
  /** Foto ya analizada (evita llamar dos veces al modelo, también en modo estricto de React) */
  const analizadaRef = useRef<string | null>(previo ? foto.base64 : null)
  const [pasoCarga, setPasoCarga] = useState(0)
  const [activo, setActivo] = useState<string | null>(null)
  /** Pide confirmar antes de dar el ambiente por limpio: la IA puede no haber visto todo */
  const [confirmarLimpio, setConfirmarLimpio] = useState(false)
  const pedidoRef = useRef(0)

  const analizar = useCallback(async () => {
    const pedido = ++pedidoRef.current
    setEstado({ tipo: 'cargando' })
    setPasoCarga(0)
    try {
      const resultado = await analizarFoto(foto.base64, ambiente, contexto, inspeccionId)
      if (pedido === pedidoRef.current) {
        setEstado({ tipo: 'listo', resultado })
        onResult?.(resultado)
      }
    } catch (e) {
      console.error(e)
      if (pedido === pedidoRef.current)
        setEstado({
          tipo: 'error',
          mensaje: mensajeDeError(e, 'No pudimos analizar la foto. Revisa tu conexión e inténtalo otra vez.'),
        })
    }
  }, [foto.base64, ambiente, onResult, contexto, inspeccionId])

  useEffect(() => {
    if (analizadaRef.current === foto.base64) return
    analizadaRef.current = foto.base64
    analizar()
  }, [analizar, foto.base64])

  // Mensajes que van cambiando mientras carga
  useEffect(() => {
    if (estado.tipo !== 'cargando') return
    const t = setInterval(() => setPasoCarga((p) => Math.min(p + 1, PASOS_CARGA.length - 1)), 1100)
    return () => clearInterval(t)
  }, [estado.tipo])

  // ---------- Cargando ----------
  if (estado.tipo === 'cargando') {
    return (
      <div className="insp__view">
        <MascotBubble img={MASCOTA.binoculares}>¡Analicemos esta imagen!</MascotBubble>
        <Foto foto={foto} ambiente={ambiente} escaneando />
        <div className="scan-status" role="status" aria-live="polite">
          <ScanSearch className="spin-slow" aria-hidden="true" />
          <span>{PASOS_CARGA[pasoCarga]}</span>
        </div>
      </div>
    )
  }

  // ---------- Error ----------
  if (estado.tipo === 'error') {
    return (
      <div className="insp__view">
        <MascotBubble img={MASCOTA.duda}>Uy, algo falló al analizar la foto.</MascotBubble>
        <Foto foto={foto} ambiente={ambiente} />
        <p className="login__error" role="alert">
          {estado.mensaje}
        </p>
        <div className="setup__footer insp__actions">
          <button type="button" className="btn btn--outline" onClick={onRetakePhoto}>
            <RefreshCw aria-hidden="true" /> Tomar otra foto
          </button>
          <button type="button" className="btn btn--primary" onClick={analizar}>
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  // ---------- Resultado ----------
  const { resultado } = estado
  const { hallazgos } = resultado
  const conAgua = hallazgos.filter((h) => h.estado === 'con_agua').length
  const destapados = hallazgos.filter((h) => h.estado === 'destapado').length
  const soloInciertos = hallazgos.length > 0 && conAgua === 0 && destapados === 0
  const sinHallazgos = hallazgos.length === 0

  const nivel = conAgua > 0 ? 'alto' : destapados > 0 ? 'medio' : soloInciertos ? 'incierto' : 'ok'

  const burbuja =
    nivel === 'ok'
      ? '¡Buen trabajo! No encontré posibles criaderos.'
      : nivel === 'incierto'
        ? 'No estoy seguro con esta foto. Revisa esos recipientes a mano.'
        : 'Encontré algunas cosas que debes revisar.'

  const mascota = nivel === 'ok' ? MASCOTA.escudo : nivel === 'incierto' ? MASCOTA.duda : MASCOTA.lupa

  return (
    <div className="insp__view">
      <MascotBubble img={mascota}>{burbuja}</MascotBubble>

      <Foto foto={foto} ambiente={ambiente} hallazgos={hallazgos} activo={activo} />

      {resultado.demo && (
        <p className="demo-note">
          <Sparkles aria-hidden="true" />
          <span>
            <strong>Modo demo:</strong> resultado de ejemplo, no corresponde a tu foto. Conecta Gemma para el
            análisis real.
          </span>
        </p>
      )}

      {/* Resumen */}
      <section className={`risk-card risk-card--${nivel}`} role="status">
        {nivel === 'ok' ? (
          <ShieldCheck className="risk-card__icon" aria-hidden="true" />
        ) : nivel === 'incierto' ? (
          <CircleHelp className="risk-card__icon" aria-hidden="true" />
        ) : (
          <AlertTriangle className="risk-card__icon" aria-hidden="true" />
        )}
        <div>
          <p className="risk-card__title">
            {nivel === 'alto'
              ? 'Riesgo detectado'
              : nivel === 'medio'
                ? 'Recipientes por revisar'
                : nivel === 'incierto'
                  ? 'Revisa a mano'
                  : 'Sin criaderos a la vista'}
          </p>
          <p className="risk-card__text">
            {resultado.resumen ||
              (sinHallazgos
                ? 'No se ven recipientes que puedan acumular agua.'
                : `Se identificaron ${hallazgos.length} recipientes para revisar.`)}
          </p>
        </div>
      </section>

      {/* Lista de hallazgos */}
      {!sinHallazgos && (
        <ol className="findings">
          {hallazgos.map((h, i) => {
            const E = ESTADO[h.estado]
            return (
              <li key={h.id}>
                <button
                  type="button"
                  className={`finding finding--${h.estado} ${activo === h.id ? 'finding--active' : ''}`}
                  onMouseEnter={() => setActivo(h.id)}
                  onMouseLeave={() => setActivo(null)}
                  onFocus={() => setActivo(h.id)}
                  onBlur={() => setActivo(null)}
                  onClick={() => setActivo((a) => (a === h.id ? null : h.id))}
                >
                  <span className="finding__num">{i + 1}</span>
                  <span className="finding__body">
                    <span className="finding__name">{h.objeto}</span>
                    <span className="finding__tag">
                      <E.icon aria-hidden="true" /> {E.label}
                    </span>
                    {h.explicacion && <span className="finding__why">{h.explicacion}</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      )}

      {sinHallazgos && (
        <p className="ai-caveat">
          La IA puede equivocarse. Si ves algún recipiente con agua que no aparece aquí, tápalo o vacíalo igual.
        </p>
      )}

      <p className="ai-badge">
        <Sparkles aria-hidden="true" />{' '}
        {resultado.demo ? 'Resultado de ejemplo (modo demo)' : `Analizado con ${nombreModelo(resultado.modelo)}`}
      </p>

      <div className="setup__footer insp__actions">
        {sinHallazgos ? (
          <>
            <button type="button" className="btn btn--outline" onClick={onRetakePhoto}>
              <RefreshCw aria-hidden="true" /> Otra foto
            </button>
            <button type="button" className="btn btn--primary" onClick={() => setConfirmarLimpio(true)}>
              Marcar como limpio <ArrowRight className="btn__arrow" aria-hidden="true" />
            </button>
          </>
        ) : (
          <button type="button" className="btn btn--primary" onClick={() => onNext(resultado)}>
            Ver mi plan de acción <ArrowRight className="btn__arrow" aria-hidden="true" />
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmarLimpio}
        titulo="¿Seguro que está limpio?"
        confirmar="Sí, está limpio"
        cancelar="Revisar otra vez"
        onConfirm={() => {
          setConfirmarLimpio(false)
          onClean()
        }}
        onCancel={() => setConfirmarLimpio(false)}
      >
        <p>
          Es por la seguridad de tu familia: la IA solo revisa lo que se ve en la foto y{' '}
          <b>puede pasar por alto un criadero</b>.
        </p>
        <ul className="insp-consent">
          <li>Mira dentro de baldes, bidones, floreros y platos de macetas.</li>
          <li>Revisa sumideros, canaletas y rincones que no salieron en la foto.</li>
        </ul>
      </ConfirmDialog>
    </div>
  )
}

/** Foto sin recortar, con cajas numeradas encima. */
function Foto({
  foto,
  ambiente,
  hallazgos = [],
  activo = null,
  escaneando = false,
}: {
  foto: FotoPreparada
  ambiente: string
  hallazgos?: Hallazgo[]
  activo?: string | null
  escaneando?: boolean
}) {
  return (
    <figure className={`analysis-photo ${escaneando ? 'analysis-photo--scan' : ''}`}>
      <div className="analysis-photo__inner">
        <img src={foto.url} alt={`Foto de ${ambiente}`} />
        {hallazgos.map((h, i) =>
          h.caja ? (
            <span
              key={h.id}
              className={`bbox bbox--${h.estado} ${activo && activo !== h.id ? 'bbox--dim' : ''}`}
              style={{
                top: `${h.caja[0] / 10}%`,
                left: `${h.caja[1] / 10}%`,
                height: `${(h.caja[2] - h.caja[0]) / 10}%`,
                width: `${(h.caja[3] - h.caja[1]) / 10}%`,
              }}
              aria-hidden="true"
            >
              <span className="bbox__num">{i + 1}</span>
            </span>
          ) : null,
        )}
        {escaneando && <span className="scan-line" aria-hidden="true" />}
      </div>
    </figure>
  )
}
