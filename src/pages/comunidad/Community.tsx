import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowRight,
  Bell,
  BellRing,
  Building2,
  ChevronDown,
  Heart,
  House,
  Landmark,
  Lightbulb,
  Menu,
  MessageCircle,
  MessagesSquare,
  BarChart3,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import Logo from '../../components/Logo'
import { MASCOTA } from '../../data/mascotas'
import {
  CONSEJOS_EJEMPLO,
  NUMEROS_EJEMPLO,
  PUBLICACIONES_EJEMPLO,
  RETOS,
  avisosEjemplo,
  type Aviso,
  type IlustracionConsejo,
  type Publicacion,
  type RetoId,
} from '../../data/comunidad'
import {
  alternarMeGusta,
  alternarRecordatorio,
  esSensible,
  fechaCorta,
  haceCuanto,
  iniciales,
  leerAvisosPublicados,
  leerMeGusta,
  leerPublicaciones,
  leerRecordatorios,
  publicar,
  borrarPublicacion,
  conServidor,
  leerCifras,
  listarAvisos,
  miMembresia,
  ubigeoDe,
  unirme,
  TIPO_DE_API,
  type CifrasApi,
  type MembresiaApi,
} from '../../services/comunidad'
import { TITULO_AVISO } from '../../data/comunidad'
import Feed from './Feed'
import { leerImpacto } from '../../utils/impacto'
import { elegirMision } from '../../utils/mision'
import { useAtrasInterno } from '../../utils/navegacion'
import type { AmbienteId, Hogar, Progreso } from '../../types'
import '../Dashboard.css'
import './Community.css'

const K_MIEMBRO = 'rikuy:comunidad:miembro'
const NOTA_SALUD = 'Rikuy no valida tratamientos ni remedios. Ante fiebre, acude al establecimiento de salud.'

type CommunityProps = {
  nombre: string
  hogar: Hogar
  progreso: Progreso
  onHome: () => void
  onImpact: () => void
  onProfile: () => void
  onAlerts: () => void
  /** Participar en un reto: abre la inspección (del ambiente indicado o el de la misión de hoy) */
  onParticipar: (ambiente?: AmbienteId) => void
  /** Autoridades: abrir la revisión de publicaciones en el panel */
  onModerar: () => void
}

function leerMiembro() {
  try {
    return localStorage.getItem(K_MIEMBRO) === '1'
  } catch {
    return false
  }
}

export default function Community({ nombre, hogar, progreso, onHome, onImpact, onProfile, onAlerts, onParticipar, onModerar }: CommunityProps) {
  const [menu, setMenu] = useState(false)
  const [miembro, setMiembro] = useState(leerMiembro)
  const [propias, setPropias] = useState<Publicacion[]>(leerPublicaciones)
  const [meGusta, setMeGusta] = useState<string[]>(leerMeGusta)
  const [recordatorios, setRecordatorios] = useState<string[]>(leerRecordatorios)
  const [verTodo, setVerTodo] = useState<Record<string, boolean>>({})
  const [borrador, setBorrador] = useState('')
  const servidor = conServidor()
  /** undefined: todavía buscando el distrito */
  const [ubigeo, setUbigeo] = useState<string | null | undefined>(servidor ? undefined : null)
  const [membresia, setMembresia] = useState<MembresiaApi | null>(null)
  const [cifras, setCifras] = useState<{ distrito: CifrasApi | null; global: CifrasApi } | null>(null)
  const [avisosServidor, setAvisosServidor] = useState<Aviso[] | null>(null)

  useEffect(() => {
    if (!servidor) return
    let vivo = true
    ;(async () => {
      const u = await ubigeoDe(hogar.distrito)
      if (!vivo) return
      setUbigeo(u)
      const [m, cg, cd, av] = await Promise.allSettled([
        miMembresia(),
        leerCifras(),
        u ? leerCifras(u) : Promise.resolve(null),
        u ? listarAvisos(u) : Promise.resolve([]),
      ])
      if (!vivo) return
      if (m.status === 'fulfilled') setMembresia(m.value)
      if (cg.status === 'fulfilled') setCifras({ global: cg.value, distrito: cd.status === 'fulfilled' ? cd.value : null })
      if (av.status === 'fulfilled')
        setAvisosServidor(
          av.value.map((a) => ({
            id: a.id,
            tipo: TIPO_DE_API[a.type],
            titulo: TITULO_AVISO[TIPO_DE_API[a.type]],
            fecha: a.date,
            lugar: a.sector,
            texto: a.text,
          })),
        )
    })()
    return () => {
      vivo = false
    }
  }, [servidor, hogar.distrito])

  useAtrasInterno(() => {
    setMenu(false)
    return true
  }, menu)

  const municipalidad = `Municipalidad de ${hogar.distrito.nombre}`
  const avisos = useMemo<Aviso[]>(() => [...leerAvisosPublicados(), ...avisosEjemplo()], [])
  const publicaciones = [...propias, ...PUBLICACIONES_EJEMPLO]

  // Datos reales de este dispositivo
  const impacto = useMemo(() => leerImpacto(), [])
  const limpios = hogar.ambientes.filter((a) => progreso.estados[a] === 'limpio').length
  const revisados = hogar.ambientes.filter((a) => progreso.estados[a] && progreso.estados[a] !== 'pendiente').length

  const progresoReto = (id: RetoId): { valor: number; total: number; texto: string } | null => {
    if (id === 'semana') {
      const total = hogar.ambientes.length || 1
      return { valor: revisados, total, texto: `${revisados} de ${total} ambientes revisados` }
    }
    if (id === 'tres-semanas') {
      const v = Math.min(progreso.racha, 3)
      return { valor: v, total: 3, texto: `${v} de 3 semanas` }
    }
    if (!hogar.ambientes.includes('azotea')) return null
    const ok = progreso.estados.azotea === 'limpio' ? 1 : 0
    return { valor: ok, total: 1, texto: ok ? 'Azotea limpia' : 'Azotea sin revisar' }
  }

  function participar(id: RetoId) {
    if (id === 'azotea') return onParticipar('azotea')
    const m = elegirMision({ hogar, progreso })
    onParticipar(m?.ambiente)
  }

  function unirse() {
    if (servidor) void unirme(ubigeo).then(setMembresia).catch(() => {})
    setMiembro(true)
    try {
      localStorage.setItem(K_MIEMBRO, '1')
    } catch {
      /* sin almacenamiento */
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (borrador.trim().length < 3) return
    setPropias(publicar(borrador, nombre || 'Tú'))
    setBorrador('')
  }

  const alternar = (k: string) => setVerTodo((v) => ({ ...v, [k]: !v[k] }))

  function irARetos() {
    setMenu(false)
    setVerTodo((v) => ({ ...v, retos: true }))
    window.setTimeout(() => document.getElementById('seccion-retos')?.scrollIntoView({ block: 'start' }), 50)
  }

  const listaAvisos: Aviso[] = avisosServidor && avisosServidor.length > 0 ? avisosServidor : avisos

  const consejosEjemplo = (
    <>
      <p className="com__ejemplo">Ejemplos de consejos (Datos de ejemplo)</p>
      <div className="com__consejos">
        {(verTodo.consejos ? CONSEJOS_EJEMPLO : CONSEJOS_EJEMPLO.slice(0, 1)).map((c) => (
          <article key={c.id} className="com__consejo">
            <Ilustracion tipo={c.ilustracion} />
            <div className="com__consejo-cuerpo">
              <h3>{c.titulo}</h3>
              <p>{c.subtitulo}</p>
              <Autor nombre={c.autor} hace={c.hace} />
              <Reacciones
                id={c.id}
                meGusta={c.meGusta}
                comentarios={c.comentarios}
                activos={meGusta}
                onMeGusta={() => setMeGusta(alternarMeGusta(c.id))}
              />
            </div>
          </article>
        ))}
      </div>
    </>
  )

  const publicacionesLocal = (
    <>
      <form className="com__nueva" onSubmit={enviar}>
        <label htmlFor="com-nueva" className="sr-only">
          Escribe una publicación
        </label>
        <textarea
          id="com-nueva"
          rows={2}
          maxLength={500}
          value={borrador}
          onChange={(e) => setBorrador(e.target.value)}
          placeholder="Comparte un consejo o cuéntanos cómo te fue revisando tu casa"
        />
        <div className="com__nueva-fila">
          <span className="com__nueva-nota">Solo visible en este dispositivo (demo)</span>
          <button type="submit" className="com__btn-verde" disabled={borrador.trim().length < 3}>
            Publicar
          </button>
        </div>
      </form>
      <ul className="com__posts">
        {(verTodo.publicaciones ? publicaciones : publicaciones.slice(0, 3)).map((p) => (
          <li key={p.id} className="com__post">
            <div className="com__post-fila">
              <div className="com__post-cuerpo">
                <Autor nombre={p.autor} hace={haceCuanto(p.hace)} />
                <p className="com__post-texto">{p.texto}</p>
              </div>
              {p.ilustracion && <Ilustracion tipo={p.ilustracion} mini />}
            </div>
            {esSensible(p.texto) && (
              <p className="com__nota-salud">
                <ShieldAlert aria-hidden="true" /> {NOTA_SALUD}
              </p>
            )}
            <div className="com__post-pie">
              <Reacciones
                id={p.id}
                meGusta={p.meGusta}
                comentarios={p.comentarios}
                activos={meGusta}
                onMeGusta={() => setMeGusta(alternarMeGusta(p.id))}
              />
              {p.propia && (
                <button type="button" className="com__borrar" onClick={() => setPropias(borrarPublicacion(p.id))}>
                  Borrar
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )

  const nav = [
    { id: 'inicio', label: 'Inicio', icon: House, onClick: onHome },
    { id: 'comunidad', label: 'Comunidad', icon: Users, onClick: () => setMenu(false), activo: true },
    { id: 'avances', label: 'Mis avances', icon: TrendingUp, onClick: onImpact },
    { id: 'retos', label: 'Retos', icon: Trophy, onClick: irARetos },
    { id: 'config', label: 'Configuración', icon: Settings, onClick: onProfile },
  ]

  return (
    <div className="com">
      {/* ---------- Barra lateral (laptop) ---------- */}
      <aside className="com__side">
        <Logo className="com__logo" />
        <nav aria-label="Secciones">
          <ul className="com__nav">
            {nav.map(({ id, label, icon: Icon, onClick, activo }) => (
              <li key={id}>
                <button
                  type="button"
                  className={`com__nav-item${activo ? ' com__nav-item--on' : ''}`}
                  aria-current={activo ? 'page' : undefined}
                  onClick={onClick}
                >
                  <Icon aria-hidden="true" /> {label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <CasitaHojas />
      </aside>

      {/* ---------- Menú del celular ---------- */}
      {menu && (
        <div className="com__drawer" role="dialog" aria-modal="true" aria-label="Menú">
          <button type="button" className="com__drawer-fondo" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
          <div className="com__drawer-panel">
            <div className="com__drawer-top">
              <Logo />
              <button type="button" className="com__icon-btn" onClick={() => setMenu(false)} aria-label="Cerrar menú">
                <X aria-hidden="true" />
              </button>
            </div>
            <ul className="com__nav">
              {nav.map(({ id, label, icon: Icon, onClick, activo }) => (
                <li key={id}>
                  <button
                    type="button"
                    className={`com__nav-item${activo ? ' com__nav-item--on' : ''}`}
                    aria-current={activo ? 'page' : undefined}
                    onClick={onClick}
                  >
                    <Icon aria-hidden="true" /> {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <main className="com__main">
        {/* ---------- Encabezado ---------- */}
        <header className="com__top">
          <button type="button" className="com__icon-btn com__burger" onClick={() => setMenu(true)} aria-label="Abrir menú">
            <Menu aria-hidden="true" />
          </button>
          <div className="com__mobile-logo">
            <Logo />
          </div>
          <div className="com__top-right">
            <button type="button" className="com__icon-btn com__bell" onClick={onAlerts} aria-label="Alertas de tu zona">
              <Bell aria-hidden="true" />
              <span className="com__bell-dot" aria-hidden="true" />
            </button>
            <button type="button" className="com__user" onClick={onProfile} aria-label={`Mi perfil: ${nombre}`}>
              <span className="com__avatar" aria-hidden="true">
                {iniciales(nombre || 'Tú')}
              </span>
              <span className="com__user-name">{nombre || 'Tú'}</span>
              <ChevronDown className="com__user-chev" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* ---------- Banner ---------- */}
        <section className="com__banner" aria-labelledby="com-titulo">
          <svg className="com__banner-hojas" viewBox="0 0 200 120" aria-hidden="true">
            <path d="M20 100C10 60 40 30 80 20 70 60 50 90 20 100Z" />
            <path d="M170 20c20 30 10 70-20 90-5-35 0-65 20-90Z" />
          </svg>
          <div className="com__banner-texto">
            <h1 id="com-titulo">Bienvenido a la Comunidad Rikuy ✨</h1>
            <p>Aprende, comparte y juntos prevengamos el dengue 💚</p>
            {miembro || membresia?.member ? (
              <p className="com__miembro">✅ Ya eres parte de la comunidad</p>
            ) : (
              <button type="button" className="com__btn-oscuro" onClick={unirse}>
                Unirse a la comunidad <ArrowRight aria-hidden="true" />
              </button>
            )}
            {membresia?.can_moderate && (
              <button type="button" className="com__btn-autoridad" onClick={onModerar}>
                <ShieldCheck aria-hidden="true" /> Revisar publicaciones de tu distrito
              </button>
            )}
          </div>
          <div className="com__banner-arte" aria-hidden="true">
            <img src={MASCOTA.lupa} alt="" width={180} height={180} />
            <SinZancudo />
          </div>
        </section>

        {/* ---------- Pestañas del celular ---------- */}
        <nav className="com__tabs" aria-label="Secciones">
          {nav.slice(1).map(({ id, label, icon: Icon, onClick, activo }) => (
            <button
              key={id}
              type="button"
              className={`com__tab${activo ? ' com__tab--on' : ''}`}
              aria-current={activo ? 'page' : undefined}
              onClick={onClick}
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="com__grid">
          {/* ---------- 1. Consejos ---------- */}
          <Tarjeta
            id="consejos"
            icono={<Lightbulb aria-hidden="true" />}
            titulo="Consejos de la comunidad"
            verTodos={() => alternar('consejos')}
            abierto={!!verTodo.consejos}
            etiqueta={servidor ? undefined : 'Datos de ejemplo'}
          >
            {servidor ? (
              <Feed
                kind="tip"
                ubigeo={ubigeo ?? null}
                verTodo={!!verTodo.consejos}
                ejemplos={consejosEjemplo}
                respaldo={consejosEjemplo}
              />
            ) : (
              consejosEjemplo
            )}
          </Tarjeta>

          {/* ---------- 5. Avisos de la municipalidad ---------- */}
          <Tarjeta
            id="avisos"
            icono={<Landmark aria-hidden="true" />}
            titulo="Avisos de tu municipalidad"
            verTodos={() => alternar('avisos')}
            abierto={!!verTodo.avisos}
          >
            <p className="com__muni">
              <Building2 aria-hidden="true" /> {municipalidad}
            </p>
            {avisosServidor && avisosServidor.length === 0 && (
              <p className="com__vacio">Tu municipalidad aún no publica avisos.</p>
            )}
            {!(avisosServidor && avisosServidor.length > 0) && (
              <p className="com__ejemplo">Ejemplo: así se verán los avisos cuando tu municipalidad se una a Rikuy</p>
            )}
            <ul className="com__avisos">
              {(verTodo.avisos ? listaAvisos : listaAvisos.slice(0, 2)).map((a) => {
                const on = recordatorios.includes(a.id)
                return (
                  <li key={a.id} className="com__aviso">
                    <span className={`com__aviso-icono com__aviso-icono--${a.tipo}`} aria-hidden="true">
                      <Landmark />
                    </span>
                    <div className="com__aviso-cuerpo">
                      <p className="com__aviso-titulo">
                        {a.titulo} {a.demo && <span className="com__chip">demo</span>}
                      </p>
                      <p className="com__aviso-meta">
                        {fechaCorta(a.fecha)} · {a.lugar}
                      </p>
                      <p className="com__aviso-texto">{a.texto}</p>
                      <button
                        type="button"
                        className={`com__recordar${on ? ' com__recordar--on' : ''}`}
                        onClick={() => setRecordatorios(alternarRecordatorio(a.id))}
                        aria-pressed={on}
                      >
                        <BellRing aria-hidden="true" /> {on ? 'Recordatorio activado' : 'Recuérdamelo'}
                      </button>
                      {on && (
                        <p className="com__recordar-nota" role="status">
                          Te avisaremos el día anterior
                        </p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Tarjeta>

          {/* ---------- 2. Últimas publicaciones ---------- */}
          <Tarjeta
            id="publicaciones"
            icono={<MessagesSquare aria-hidden="true" />}
            titulo="Últimas publicaciones"
            verTodos={() => alternar('publicaciones')}
            abierto={!!verTodo.publicaciones}
            etiqueta={servidor ? undefined : 'Datos de ejemplo'}
          >
            {servidor ? (
              <Feed
                kind="post"
                ubigeo={ubigeo ?? null}
                verTodo={!!verTodo.publicaciones}
                ejemplos={null}
                respaldo={publicacionesLocal}
              />
            ) : (
              publicacionesLocal
            )}
          </Tarjeta>

          {/* ---------- 3. Números ---------- */}
          <Tarjeta id="numeros" icono={<BarChart3 aria-hidden="true" />} titulo="Nuestra comunidad en números">
            <h3 className="com__sub">Tu hogar (datos reales de este dispositivo)</h3>
            <div className="com__nums">
              <Numero valor={impacto.criaderos} etiqueta="criaderos eliminados" />
              <Numero valor={`${limpios}/${hogar.ambientes.length}`} etiqueta="ambientes protegidos" />
              <Numero valor={progreso.racha} etiqueta={progreso.racha === 1 ? 'semana de racha' : 'semanas de racha'} />
            </div>
            {cifras ? (
              <>
                {cifras.distrito && (
                  <>
                    <h3 className="com__sub">Tu distrito ({hogar.distrito.nombre})</h3>
                    <div className="com__nums">
                      <Numero valor={cifra(cifras.distrito.members)} etiqueta="miembros" />
                      <Numero valor={cifra(cifras.distrito.criaderos_eliminados)} etiqueta="criaderos eliminados" />
                      <Numero valor={cifra(cifras.distrito.homes_with_clean_room)} etiqueta="hogares más seguros" />
                    </div>
                  </>
                )}
                <h3 className="com__sub">Toda la comunidad Rikuy</h3>
                <div className="com__nums">
                  <Numero valor={cifra(cifras.global.members)} etiqueta="miembros" />
                  <Numero valor={cifra(cifras.global.posts)} etiqueta="publicaciones" />
                  <Numero valor={cifra(cifras.global.criaderos_eliminados)} etiqueta="criaderos eliminados" />
                </div>
                <p className="com__nota-cifras">Solo cifras agregadas y anónimas. Con menos de 5 casos en un distrito no se muestra el número.</p>
              </>
            ) : (
              <>
                <h3 className="com__sub">
                  La comunidad <span className="com__chip com__chip--ejemplo">Datos de ejemplo</span>
                </h3>
                <div className="com__nums com__nums--ejemplo">
                  <Numero valor={NUMEROS_EJEMPLO.miembros.toLocaleString('es-PE')} etiqueta="miembros" />
                  <Numero valor={NUMEROS_EJEMPLO.consejos.toLocaleString('es-PE')} etiqueta="consejos" />
                  <Numero valor={NUMEROS_EJEMPLO.hogaresSeguros.toLocaleString('es-PE')} etiqueta="hogares más seguros" />
                </div>
              </>
            )}
          </Tarjeta>

          {/* ---------- 4. Retos ---------- */}
          <Tarjeta
            id="retos"
            icono={<Trophy aria-hidden="true" />}
            titulo="Retos activos"
            verTodos={() => alternar('retos')}
            abierto={!!verTodo.retos}
          >
            <ul className="com__retos">
              {(verTodo.retos ? RETOS : RETOS.slice(0, 1)).map((r, i) => {
                const pr = progresoReto(r.id)
                return (
                  <li key={r.id} className={`com__reto${i === 0 ? ' com__reto--destacado' : ''}`}>
                    <div className="com__reto-cuerpo">
                      <h3>{r.titulo}</h3>
                      <p>{r.texto}</p>
                      {pr ? (
                        <>
                          <div
                            className="com__barra"
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={pr.total}
                            aria-valuenow={pr.valor}
                            aria-label={r.titulo}
                          >
                            <span style={{ width: `${Math.round((pr.valor / pr.total) * 100)}%` }} />
                          </div>
                          <p className="com__reto-prog">{pr.texto}</p>
                        </>
                      ) : (
                        <p className="com__reto-prog">No tienes azotea registrada en tu casa.</p>
                      )}
                      {pr && (
                        <button type="button" className="com__btn-verde" onClick={() => participar(r.id)}>
                          Participar <ArrowRight aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    {i === 0 && <CasaEscudo />}
                  </li>
                )
              })}
            </ul>
          </Tarjeta>
        </div>
      </main>
    </div>
  )
}

/* ---------- Piezas ---------- */

function Tarjeta({
  id,
  icono,
  titulo,
  verTodos,
  abierto,
  etiqueta,
  children,
}: {
  id: string
  icono: ReactNode
  titulo: string
  verTodos?: () => void
  abierto?: boolean
  etiqueta?: string
  children: ReactNode
}) {
  return (
    <section id={`seccion-${id}`} className={`com__card com__card--${id}`} aria-labelledby={`com-${id}`}>
      <div className="com__card-head">
        <span className="com__card-icon">{icono}</span>
        <h2 id={`com-${id}`}>{titulo}</h2>
        {etiqueta && <span className="com__chip com__chip--ejemplo">{etiqueta}</span>}
        {verTodos && (
          <button type="button" className="com__ver" onClick={verTodos} aria-expanded={abierto}>
            {abierto ? 'Ver menos' : 'Ver todos'} <ArrowRight aria-hidden="true" />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

function Autor({ nombre, hace }: { nombre: string; hace: string }) {
  return (
    <p className="com__autor">
      <span className="com__avatar com__avatar--mini" aria-hidden="true">
        {iniciales(nombre)}
      </span>
      <span className="com__autor-nombre">{nombre}</span>
      <span className="com__autor-hace">· {hace}</span>
    </p>
  )
}

function Reacciones({
  id,
  meGusta,
  comentarios,
  activos,
  onMeGusta,
}: {
  id: string
  meGusta: number
  comentarios: number
  activos: string[]
  onMeGusta: () => void
}) {
  const on = activos.includes(id)
  return (
    <div className="com__reacciones">
      <button type="button" className={`com__reac${on ? ' com__reac--on' : ''}`} onClick={onMeGusta} aria-pressed={on}>
        <Heart aria-hidden="true" /> {meGusta + (on ? 1 : 0)}
        <span className="sr-only"> me gusta</span>
      </button>
      <span className="com__reac com__reac--estatico">
        <MessageCircle aria-hidden="true" /> {comentarios}
        <span className="sr-only"> comentarios</span>
      </span>
    </div>
  )
}

function Numero({ valor, etiqueta }: { valor: number | string; etiqueta: string }) {
  return (
    <div className="com__num">
      <strong className={/\d/.test(String(valor)) ? undefined : 'com__num-pocos'}>{valor}</strong>
      <span>{etiqueta}</span>
    </div>
  )
}

/** Ilustraciones propias (sin fotos de personas). */
function Ilustracion({ tipo, mini = false }: { tipo: IlustracionConsejo; mini?: boolean }) {
  const titulo = {
    macetas: 'Ilustración: maceta con su plato sin agua',
    balde: 'Ilustración: balde tapado',
    llantas: 'Ilustración: llantas bajo techo',
    canaleta: 'Ilustración: canaleta del techo limpia',
  }[tipo]
  return (
    <svg className={`com__ilus${mini ? ' com__ilus--mini' : ''}`} viewBox="0 0 160 110" role="img" aria-label={titulo}>
      <rect width="160" height="110" rx="14" fill="#eaf6df" />
      <circle cx="132" cy="22" r="12" fill="#ffd21f" opacity="0.8" />
      {tipo === 'macetas' && (
        <>
          <path d="M45 88h50l-6 10H51z" fill="#c9895f" />
          <path d="M52 58h36l-5 30H57z" fill="#d9774a" />
          <path d="M70 58c-10-14-2-30 10-34-2 12 4 22-10 34Z" fill="#2e9e44" />
          <path d="M70 58c8-12 22-12 28-6-10 0-18 4-28 6Z" fill="#8cc63f" />
          <path d="M108 70l14 14m0-14-14 14" stroke="#2e9e44" strokeWidth="5" strokeLinecap="round" />
        </>
      )}
      {tipo === 'balde' && (
        <>
          <path d="M50 44h60l-8 52H58z" fill="#3a7bd5" />
          <rect x="44" y="36" width="72" height="10" rx="5" fill="#1f6f30" />
          <path d="M60 36c0-14 40-14 40 0" fill="none" stroke="#1f6f30" strokeWidth="4" />
          <path d="M118 70l8 8 14-16" fill="none" stroke="#2e9e44" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {tipo === 'llantas' && (
        <>
          <path d="M20 40 80 20l60 20" fill="none" stroke="#4a2e22" strokeWidth="6" strokeLinecap="round" />
          <circle cx="62" cy="76" r="22" fill="#333" />
          <circle cx="62" cy="76" r="10" fill="#eaf6df" />
          <circle cx="104" cy="76" r="22" fill="#444" />
          <circle cx="104" cy="76" r="10" fill="#eaf6df" />
        </>
      )}
      {tipo === 'canaleta' && (
        <>
          <path d="M14 46 80 18l66 28" fill="#d9774a" />
          <rect x="20" y="46" width="120" height="10" rx="5" fill="#8a8f8b" />
          <rect x="30" y="56" width="100" height="44" fill="#fff8ee" />
          <rect x="70" y="72" width="20" height="28" fill="#c9895f" />
          <path d="M120 64l6 6 12-14" fill="none" stroke="#2e9e44" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  )
}

/** Señal de "prohibido zancudo". */
function SinZancudo() {
  return (
    <svg className="com__sin-zancudo" viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="34" fill="#fff" stroke="#e5484d" strokeWidth="7" />
      <ellipse cx="40" cy="42" rx="6" ry="14" fill="#4a2e22" />
      <circle cx="40" cy="26" r="5" fill="#4a2e22" />
      <ellipse cx="30" cy="36" rx="9" ry="5" fill="#a9c7ea" transform="rotate(-30 30 36)" />
      <ellipse cx="50" cy="36" rx="9" ry="5" fill="#a9c7ea" transform="rotate(30 50 36)" />
      <path d="M34 50l-8 8M46 50l8 8M34 44l-10 2M46 44l10 2" stroke="#4a2e22" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 64 64 16" stroke="#e5484d" strokeWidth="7" strokeLinecap="round" />
    </svg>
  )
}

/** Casa con escudo (reto de la semana). */
function CasaEscudo() {
  return (
    <svg className="com__casa-escudo" viewBox="0 0 120 110" aria-hidden="true">
      <path d="M14 54 56 18l42 36" fill="none" stroke="#1f6f30" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24 50v46h64V50" fill="#fff8ee" stroke="#1f6f30" strokeWidth="6" strokeLinejoin="round" />
      <rect x="48" y="70" width="16" height="26" rx="3" fill="#8cc63f" />
      <path d="M90 52c10 4 18 4 24 2v20c0 14-10 22-24 28-14-6-24-14-24-28V54c6 2 14 2 24-2Z" fill="#2e9e44" />
      <path d="M80 76l7 7 14-15" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Casita con hojas al pie de la barra lateral. */
function CasitaHojas() {
  return (
    <svg className="com__casita" viewBox="0 0 160 110" aria-hidden="true">
      <ellipse cx="80" cy="100" rx="70" ry="10" fill="#d4ebbd" />
      <path d="M40 60 80 28l40 32" fill="#2e9e44" />
      <rect x="48" y="58" width="64" height="40" fill="#fff8ee" />
      <rect x="72" y="72" width="16" height="26" fill="#8cc63f" />
      <path d="M22 96c-6-20 6-34 20-38-2 14-6 28-20 38Z" fill="#8cc63f" />
      <path d="M140 96c6-20-6-34-20-38 2 14 6 28 20 38Z" fill="#2e9e44" />
    </svg>
  )
}

/** Número de la comunidad; null = celda pequeña suprimida por privacidad. */
function cifra(v: number | null): string {
  return v === null ? 'Aún pocos datos' : v.toLocaleString('es-PE')
}
