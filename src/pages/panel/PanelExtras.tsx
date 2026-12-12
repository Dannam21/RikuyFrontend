import { useEffect, useState, type FormEvent } from 'react'
import { Activity, Check, Loader2, Megaphone, ShieldAlert, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react'
import { api } from '../../services/api'
import { CONECTADO, usuarioActual } from '../../services/firebase'
import {
  borrarAviso,
  colaModeracion,
  conServidor,
  crearAviso,
  fechaCorta,
  haceCuanto,
  leerAvisosPublicados,
  miMembresia,
  publicarAviso,
  revisar,
  TIPO_A_API,
  type MembresiaApi,
  type PendienteApi,
} from '../../services/comunidad'
import { ApiError } from '../../services/api'
import { TITULO_AVISO, type Aviso, type TipoAviso } from '../../data/comunidad'

/* ---------- Casos reales del distrito (GET /api/dengue/districts) ---------- */
type Coincidencia = { ubigeo: string; district: string; province: string; department: string }
type Anio = { year: number; total: number; confirmed: number; probable: number }
type Estadisticas = {
  district: string
  province: string
  yearly: Anio[]
  dataset: { name: string; year_range: number[]; limitations: string }
}

function normalizar(t: string) {
  return t
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

type EstadoCasos =
  | { tipo: 'sin-sesion' }
  | { tipo: 'cargando' }
  | { tipo: 'error' }
  | { tipo: 'no-encontrado' }
  | { tipo: 'listo'; datos: Estadisticas }

export function CasosDistrito({ distrito }: { distrito: string }) {
  const conSesion = CONECTADO && !!usuarioActual()
  const [estado, setEstado] = useState<EstadoCasos>(conSesion ? { tipo: 'cargando' } : { tipo: 'sin-sesion' })

  useEffect(() => {
    if (!conSesion) return
    let vivo = true
    ;(async () => {
      try {
        setEstado({ tipo: 'cargando' })
        const q = encodeURIComponent(distrito)
        const lista = await api<Coincidencia[]>(`/api/dengue/districts?query=${q}`, { privada: true })
        const objetivo = normalizar(distrito)
        const m = lista.find((d) => normalizar(d.district) === objetivo) ?? null
        if (!m) {
          if (vivo) setEstado({ tipo: 'no-encontrado' })
          return
        }
        const datos = await api<Estadisticas>(`/api/dengue/districts/${m.ubigeo}`, { privada: true })
        if (vivo) setEstado({ tipo: 'listo', datos })
      } catch {
        if (vivo) setEstado({ tipo: 'error' })
      }
    })()
    return () => {
      vivo = false
    }
  }, [distrito, conSesion])

  return (
    <section className="pcard pextra" aria-labelledby="casos-title">
      <h2 id="casos-title" className="pcard__title">
        <Activity aria-hidden="true" /> Casos de dengue notificados en {distrito}
      </h2>
      {estado.tipo === 'sin-sesion' && (
        <p className="pextra__nota">Inicia sesión en Rikuy para ver los casos notificados reales del distrito.</p>
      )}
      {estado.tipo === 'cargando' && (
        <p className="pextra__nota" role="status">
          <Loader2 className="spin" aria-hidden="true" /> Cargando casos…
        </p>
      )}
      {estado.tipo === 'error' && <p className="pextra__nota">No pudimos cargar los casos del distrito.</p>}
      {estado.tipo === 'no-encontrado' && (
        <p className="pextra__nota">No encontramos casos notificados para este distrito en los datos oficiales.</p>
      )}
      {estado.tipo === 'listo' && <Casos datos={estado.datos} />}
    </section>
  )
}

function Casos({ datos }: { datos: Estadisticas }) {
  const anios = [...datos.yearly].sort((a, b) => b.year - a.year).slice(0, 3)
  const max = Math.max(1, ...anios.map((a) => a.total))
  const [desde, hasta] = datos.dataset.year_range
  return (
    <>
      <ul className="pextra__anios">
        {anios.map((a) => (
          <li key={a.year}>
            <span className="pextra__anio">{a.year}</span>
            <span className="pextra__barra" aria-hidden="true">
              <span style={{ width: `${(a.total / max) * 100}%` }} />
            </span>
            <strong>{a.total.toLocaleString('es-PE')}</strong>
            <small>
              {a.confirmed.toLocaleString('es-PE')} confirmados · {a.probable.toLocaleString('es-PE')} probables
            </small>
          </li>
        ))}
      </ul>
      <p className="pextra__fuente">
        Fuente: CDC-Minsa, {datos.dataset.name} · periodo {desde}–{hasta}. El último año puede estar incompleto.
      </p>
    </>
  )
}

/* ---------- Publicar un aviso para los vecinos (demo, localStorage) ---------- */
const TIPOS: { id: TipoAviso; label: string }[] = [
  { id: 'recojo', label: 'Recojo de inservibles' },
  { id: 'fumigacion', label: 'Fumigación' },
  { id: 'brigada', label: 'Visita de brigada' },
  { id: 'otro', label: 'Otro' },
]

export function PublicarAviso() {
  const [tipo, setTipo] = useState<TipoAviso>('recojo')
  const [fecha, setFecha] = useState('')
  const [lugar, setLugar] = useState('')
  const [texto, setTexto] = useState('')
  const [avisos, setAvisos] = useState<Aviso[]>(leerAvisosPublicados)
  const [ok, setOk] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const membresia = useMembresia()
  const servidor = conServidor()

  const valido = !!fecha && lugar.trim().length >= 2 && texto.trim().length >= 5

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!valido || enviando) return
    setError(null)
    setOk(null)
    if (!servidor) {
      setAvisos(publicarAviso({ tipo, fecha, lugar, texto }))
      setOk('Aviso publicado (demo, solo en este dispositivo)')
    } else {
      const ubigeo = membresia?.moderation_ubigeo
      if (!membresia?.can_moderate || !ubigeo) {
        setError('Solo cuentas municipales pueden publicar avisos')
        return
      }
      setEnviando(true)
      try {
        await crearAviso({ ubigeo, type: TIPO_A_API[tipo], date: fecha, sector: lugar.trim(), text: texto.trim() })
        setOk('Aviso publicado: ya lo ven los vecinos de tu distrito en la Comunidad Rikuy')
      } catch (err) {
        setError(
          err instanceof ApiError && err.status === 403
            ? 'Solo cuentas municipales pueden publicar avisos'
            : 'No pudimos publicar el aviso. Inténtalo otra vez.',
        )
        setEnviando(false)
        return
      }
      setEnviando(false)
    }
    setLugar('')
    setTexto('')
  }

  return (
    <section className="pcard pextra" aria-labelledby="aviso-title">
      <h2 id="aviso-title" className="pcard__title">
        <Megaphone aria-hidden="true" /> Publicar un aviso para los vecinos
      </h2>
      <p className="pextra__nota">
        {servidor
          ? 'El aviso aparece en «Avisos de tu municipalidad» de la Comunidad Rikuy para los vecinos de tu distrito.'
          : 'El aviso aparece en «Avisos de tu municipalidad» de la Comunidad Rikuy. Sin sesión es una demo: solo se ve en este dispositivo.'}
      </p>
      <form className="pextra__form" onSubmit={enviar}>
        <label>
          Tipo
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoAviso)}>
            {TIPOS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label>
          Sector
          <input
            type="text"
            value={lugar}
            maxLength={80}
            onChange={(e) => setLugar(e.target.value)}
            placeholder="Ej.: Sector 3, Mz. A a la F"
            required
          />
        </label>
        <label className="pextra__full">
          Texto del aviso
          <textarea
            rows={3}
            value={texto}
            maxLength={300}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Ej.: Saquen sus inservibles a la puerta desde las 7 a. m."
            required
          />
        </label>
        <div className="pextra__full pextra__acciones">
          <button type="submit" className="btn btn--primary" disabled={!valido || enviando}>
            {enviando ? 'Publicando…' : 'Publicar aviso'}
          </button>
          {ok && (
            <span role="status" className="pextra__ok">
              {ok}
            </span>
          )}
          {error && (
            <span role="alert" className="pextra__error">
              {error}
            </span>
          )}
        </div>
      </form>
      {!servidor && avisos.length > 0 && (
        <ul className="pextra__lista">
          {avisos.map((a) => (
            <li key={a.id}>
              <span>
                <strong>{TITULO_AVISO[a.tipo]}</strong> · {fechaCorta(a.fecha)} · {a.lugar} <em>demo</em>
              </span>
              <button
                type="button"
                className="pextra__borrar"
                onClick={() => setAvisos(borrarAviso(a.id))}
                aria-label={`Borrar aviso ${TITULO_AVISO[a.tipo]} del ${fechaCorta(a.fecha)}`}
              >
                <Trash2 aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function NotaPrivacidad() {
  return (
    <p className="pextra__privacidad">
      <ShieldCheck aria-hidden="true" /> Solo se muestran datos agregados y anónimos. Rikuy no comparte direcciones,
      nombres ni fotos de las familias.
    </p>
  )
}

/* ---------- Membresía (rol) de la cuenta actual ---------- */
function useMembresia(): MembresiaApi | null {
  const [m, setM] = useState<MembresiaApi | null>(null)
  useEffect(() => {
    if (!conServidor()) return
    let vivo = true
    miMembresia()
      .then((r) => vivo && setM(r))
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [])
  return m
}

/* ---------- Revisión de publicaciones (autoridades del distrito) ---------- */
export function RevisionComunidad() {
  const membresia = useMembresia()
  const [items, setItems] = useState<PendienteApi[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [hecho, setHecho] = useState<string | null>(null)
  const puede = !!membresia?.can_moderate

  useEffect(() => {
    if (!puede) return
    let vivo = true
    colaModeracion()
      .then((r) => vivo && setItems(r.items))
      .catch(() => vivo && setError('No pudimos cargar la cola de revisión.'))
    return () => {
      vivo = false
    }
  }, [puede])

  async function decidir(i: PendienteApi, decision: 'approve' | 'reject') {
    setError(null)
    try {
      await revisar(i.type, i.id, decision)
      setItems((l) => l?.filter((x) => x.id !== i.id) ?? null)
      setHecho(decision === 'approve' ? 'Aprobado: ya es visible para los vecinos.' : 'Rechazado: no se publicará.')
    } catch {
      setError('No pudimos guardar la decisión. Inténtalo otra vez.')
    }
  }

  if (!conServidor()) return null
  return (
    <section className="pcard pextra prevision" aria-labelledby="revision-title">
      <h2 id="revision-title" className="pcard__title">
        <ShieldCheck aria-hidden="true" /> Revisión de publicaciones de la Comunidad
      </h2>
      {!membresia ? (
        <p className="pextra__nota" role="status">
          <Loader2 className="spin" aria-hidden="true" /> Comprobando tu cuenta…
        </p>
      ) : !puede ? (
        <p className="pextra__nota">Solo las cuentas municipales y de salud del distrito pueden revisar publicaciones.</p>
      ) : (
        <>
          <p className="pextra__nota">
            Gemma publica directo lo que sirve a la comunidad. Aquí llega lo dudoso y lo que habla de salud o remedios
            {membresia.moderation_ubigeo ? ` (distrito ${membresia.moderation_ubigeo})` : ''}.
          </p>
          {hecho && (
            <p className="pextra__ok" role="status">
              {hecho}
            </p>
          )}
          {error && (
            <p className="pextra__error" role="alert">
              {error}
            </p>
          )}
          {items === null ? (
            <p className="pextra__nota" role="status">
              <Loader2 className="spin" aria-hidden="true" /> Cargando…
            </p>
          ) : items.length === 0 ? (
            <p className="pextra__nota">No hay nada pendiente. ✅</p>
          ) : (
            <ul className="prevision__lista">
              {items.map((i) => (
                <li key={i.id} className="prevision__item">
                  <p className="prevision__meta">
                    <strong>{i.type === 'post' ? (i.kind === 'tip' ? 'Consejo' : 'Publicación') : 'Comentario'}</strong> de{' '}
                    {i.author_alias} · {haceCuanto(i.created_at)}
                  </p>
                  {i.title && <p className="prevision__titulo">{i.title}</p>}
                  <p className="prevision__texto">{i.text}</p>
                  {i.flags.includes('health_note') && (
                    <p className="prevision__salud">
                      <ShieldAlert aria-hidden="true" /> Habla de salud o remedios
                    </p>
                  )}
                  {i.ai_reason && (
                    <p className="prevision__ia">
                      <Sparkles aria-hidden="true" /> {i.ai_reason}
                    </p>
                  )}
                  <div className="prevision__botones">
                    <button type="button" className="btn btn--outline" onClick={() => decidir(i, 'reject')}>
                      <X aria-hidden="true" /> Rechazar
                    </button>
                    <button type="button" className="btn btn--primary" onClick={() => decidir(i, 'approve')}>
                      <Check aria-hidden="true" /> Aprobar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
