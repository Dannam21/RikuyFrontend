import { useMemo, useState } from 'react'
import { Check, ChevronDown, Info } from 'lucide-react'
import MascotBubble from '../../components/MascotBubble'
import { MASCOTA } from '../../data/mascotas'
import { ACCIONES_GENERALES, ICONO_ACCION, armarPlan, type ModoInspeccion } from '../../data/acciones'
import { ACCIONES_GENERALES_INUNDACION } from '../../data/inundacion'
import type { ResultadoAnalisis } from '../../services/analisis'

const PRIORIDAD = {
  con_agua: 'Urgente',
  destapado: 'Importante',
  incierto: 'Revisar',
} as const

type ActionPlanStepProps = {
  resultado: ResultadoAnalisis
  ambiente: string
  /** Tareas ya marcadas (para no perderlas si la persona vuelve atrás) */
  hechas: string[]
  onChange: (hechas: string[]) => void
  onDone: () => void
  /** Guardar los hallazgos como pendientes y salir */
  onLater: () => void
  modo?: ModoInspeccion
}

export default function ActionPlanStep({
  resultado,
  ambiente,
  hechas,
  onChange,
  onDone,
  onLater,
  modo = 'casa',
}: ActionPlanStepProps) {
  const tareas = useMemo(() => armarPlan(resultado.hallazgos, modo), [resultado.hallazgos, modo])
  const generales = modo === 'inundacion' ? ACCIONES_GENERALES_INUNDACION : ACCIONES_GENERALES
  const tituloGenerales =
    modo === 'inundacion' ? 'Qué hacer después de las lluvias' : 'Recomendaciones del Minsa para toda la casa'
  const [verGenerales, setVerGenerales] = useState(false)

  const total = tareas.length
  const listas = tareas.filter((t) => hechas.includes(t.id)).length
  const todasListas = total > 0 && listas === total
  const porcentaje = total ? Math.round((listas / total) * 100) : 0

  function toggle(id: string) {
    onChange(hechas.includes(id) ? hechas.filter((x) => x !== id) : [...hechas, id])
  }

  return (
    <div className="insp__view">
      <MascotBubble img={MASCOTA.checklist}>
        {todasListas ? '¡Excelente! Ahora verifiquemos con una nueva foto.' : 'Haz estas acciones y márcalas al terminar.'}
      </MascotBubble>

      {/* Encabezado del plan */}
      <section className="plan-head">
        <div className="plan-head__top">
          <h2 className="plan-head__title">Tu plan para {articulo(ambiente)}</h2>
          <span className="plan-head__count">
            {listas} de {total}
          </span>
        </div>
        <div
          className="plan-progress"
          role="progressbar"
          aria-valuenow={listas}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Acciones completadas"
        >
          <span style={{ width: `${porcentaje}%` }} />
        </div>
      </section>

      {/* Tareas */}
      <ul className="tasks">
        {tareas.map((t) => {
          const Icon = ICONO_ACCION[t.tipo]
          const hecha = hechas.includes(t.id)
          return (
            <li key={t.id}>
              <button
                type="button"
                className={`task task--${t.estado} ${hecha ? 'task--done' : ''}`}
                aria-pressed={hecha}
                onClick={() => toggle(t.id)}
              >
                <span className="task__icon">
                  <Icon aria-hidden="true" />
                  <span className="task__num">{t.numero}</span>
                </span>
                <span className="task__body">
                  <span className="task__meta">
                    <span className="task__obj">{t.objeto}</span>
                    <span className="task__prio">{PRIORIDAD[t.estado]}</span>
                  </span>
                  <span className="task__title">{t.titulo}</span>
                  <span className="task__detail">{t.detalle}</span>
                </span>
                <span className="task__check" aria-hidden="true">
                  {hecha && <Check />}
                </span>
                <span className="sr-only">{hecha ? 'Hecho' : 'Pendiente'}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {/* Recomendaciones generales (como en el diseño) */}
      <section className="general">
        <button
          type="button"
          className="general__toggle"
          aria-expanded={verGenerales}
          onClick={() => setVerGenerales((v) => !v)}
        >
          <Info aria-hidden="true" />
          <span>{tituloGenerales}</span>
          <ChevronDown className={`general__chev ${verGenerales ? 'general__chev--open' : ''}`} aria-hidden="true" />
        </button>
        {verGenerales && (
          <ol className="general__list">
            {generales.map(({ tipo, titulo, texto, icon: Icon }, i) => (
              <li key={tipo} className="general__item">
                <span className="general__n">{i + 1}</span>
                <Icon className="general__icon" aria-hidden="true" />
                <span>
                  <strong>{titulo}</strong>
                  <span>{texto}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="setup__footer">
        {!todasListas && <p className="plan-hint">Marca cada acción cuando la termines.</p>}
        <button type="button" className="btn btn--primary" disabled={!todasListas} onClick={onDone}>
          <Check aria-hidden="true" /> Listo, ya realicé las acciones
        </button>
        {!todasListas && (
          <button type="button" className="link plan-later" onClick={onLater}>
            Lo haré después
          </button>
        )}
      </div>
    </div>
  )
}

/** "el patio", "la azotea", "el baño"… */
function articulo(ambiente: string) {
  const a = ambiente.toLowerCase()
  const especiales: Record<string, string> = {
    'desagües y canaletas': 'los desagües y canaletas',
    'pisos de la casa': 'los pisos de la casa',
    'frente y alrededores': 'el frente y alrededores',
    'patio y charcos': 'el patio',
    'techo y azotea': 'el techo y la azotea',
  }
  if (especiales[a]) return especiales[a]
  const femeninos = ['azotea', 'cocina', 'lavandería', 'cochera']
  return `${femeninos.includes(a) ? 'la' : 'el'} ${a}`
}
