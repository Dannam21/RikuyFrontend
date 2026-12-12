import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Bug,
  CalendarCheck,
  CalendarPlus,
  ClipboardList,
  Download,
  House,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'
import Logo from '../../components/Logo'
import { DISTRITOS_PANEL, obtenerPanel, type DatosPanel, type ZonaPanel } from '../../services/panel'
import ReportsChart from './ReportsChart'
import { CasosDistrito, NotaPrivacidad, PublicarAviso, RevisionComunidad } from './PanelExtras'
import ZoneMap, { COLOR_PRIORIDAD, ETIQUETA_PRIORIDAD } from './ZoneMap'
import '../Auth.css'
import '../inspeccion/Inspection.css'
import './Panel.css'

const VISITAS_KEY = 'rikuy:visitas'

function leerVisitas(): string[] {
  try {
    return JSON.parse(localStorage.getItem(VISITAS_KEY) ?? '[]') as string[]
  } catch {
    return []
  }
}

type CommunityPanelProps = {
  onExit: () => void
}

export default function CommunityPanel({ onExit }: CommunityPanelProps) {
  const [distrito, setDistrito] = useState(DISTRITOS_PANEL[0])
  const [semanas, setSemanas] = useState(4)
  const [datos, setDatos] = useState<DatosPanel | null>(null)
  const [error, setError] = useState(false)
  const [seleccionada, setSeleccionada] = useState<string | null>(null)
  /** Visitas programadas por el promotor (por ahora guardadas en este navegador) */
  const [visitas, setVisitas] = useState<string[]>(leerVisitas)

  const cargar = useCallback(async () => {
    setError(false)
    setDatos(null)
    try {
      const d = await obtenerPanel(distrito, semanas)
      setDatos(d)
      setSeleccionada(d.zonas[0]?.id ?? null)
    } catch (e) {
      console.error(e)
      setError(true)
    }
  }, [distrito, semanas])

  useEffect(() => {
    cargar()
  }, [cargar])

  useEffect(() => {
    try {
      localStorage.setItem(VISITAS_KEY, JSON.stringify(visitas))
    } catch {
      /* sin almacenamiento */
    }
  }, [visitas])

  const claveVisita = (z: ZonaPanel) => `${distrito}:${z.id}`

  function toggleVisita(z: ZonaPanel) {
    const k = claveVisita(z)
    setVisitas((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]))
  }

  function programarPrioritarias() {
    if (!datos) return
    const nuevas = datos.zonas.filter((z) => z.nivel === 'alta').map(claveVisita)
    setVisitas((v) => Array.from(new Set([...v, ...nuevas])))
  }

  function descargarCsv() {
    if (!datos) return
    const filas = [
      ['Prioridad', 'Zona', 'Nivel', 'Criaderos reportados', 'Con agua visible', 'Viviendas revisadas', 'Última visita', 'Visita programada'],
      ...datos.zonas.map((z, i) => [
        String(i + 1),
        z.nombre,
        z.nivel,
        String(z.criaderos),
        String(z.conAgua),
        String(z.viviendasRevisadas),
        z.ultimaVisita ? new Date(z.ultimaVisita).toLocaleDateString('es-PE') : 'Sin visita',
        visitas.includes(claveVisita(z)) ? 'Sí' : 'No',
      ]),
    ]
    const csv = filas.map((f) => f.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')
    const nota = datos.demo ? '"DATOS DE EJEMPLO - NO SON REALES"\n' : ''
    const blob = new Blob(['﻿' + nota + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `rikuy-reporte-${distrito.toLowerCase().replace(/\s+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const totales = useMemo(() => {
    if (!datos) return null
    return {
      prioritarias: datos.zonas.filter((z) => z.nivel === 'alta').length,
      criaderos: datos.zonas.reduce((s, z) => s + z.criaderos, 0),
      viviendas: datos.zonas.reduce((s, z) => s + z.viviendasRevisadas, 0),
      visitas: datos.zonas.filter((z) => visitas.includes(`${distrito}:${z.id}`)).length,
    }
  }, [datos, visitas, distrito])

  const zonaSel = datos?.zonas.find((z) => z.id === seleccionada) ?? null

  return (
    <div className="panel">
      {/* Menú lateral */}
      <aside className="panel__side">
        <Logo className="panel__logo" />
        <nav aria-label="Secciones del panel">
          <ul className="panel__nav">
            <li>
              <a className="panel__nav-item panel__nav-item--on" aria-current="page" href="#panel">
                <LayoutDashboard aria-hidden="true" /> Inicio
              </a>
            </li>
            {[
              { label: 'Zonas', icon: MapPin },
              { label: 'Reportes', icon: ClipboardList },
              { label: 'Visitas', icon: CalendarCheck },
              { label: 'Equipos', icon: Users },
            ].map(({ label, icon: Icon }) => (
              <li key={label}>
                <span className="panel__nav-item panel__nav-item--off" aria-disabled="true">
                  <Icon aria-hidden="true" /> {label} <small>Pronto</small>
                </span>
              </li>
            ))}
          </ul>
        </nav>
        <button type="button" className="panel__exit" onClick={onExit}>
          <LogOut aria-hidden="true" /> Salir del panel
        </button>
      </aside>

      <main className="panel__main">
        {/* Encabezado */}
        <header className="panel__top">
          <div className="panel__mobile-brand">
            <Logo />
          </div>
          <div className="panel__user">
            <UserRound aria-hidden="true" /> Municipalidad · Promotor de salud
          </div>
          <button type="button" className="panel__exit panel__exit--mobile" onClick={onExit} aria-label="Salir del panel">
            <LogOut aria-hidden="true" />
          </button>
        </header>

        <div className="panel__titlebar">
          <div>
            <h1 className="panel__title">Panel de la municipalidad</h1>
            <p className="panel__subtitle">Dónde hay más criaderos en tu distrito, sin datos personales</p>
          </div>
          <div className="panel__filters">
            <label className="pfilter">
              <span className="sr-only">Periodo</span>
              <CalendarCheck aria-hidden="true" />
              <select value={semanas} onChange={(e) => setSemanas(Number(e.target.value))}>
                <option value={4}>Últimas 4 semanas</option>
                <option value={8}>Últimas 8 semanas</option>
              </select>
            </label>
            <label className="pfilter">
              <span className="sr-only">Distrito</span>
              <MapPin aria-hidden="true" />
              <select value={distrito} onChange={(e) => setDistrito(e.target.value)}>
                {DISTRITOS_PANEL.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {!datos && !error && (
          <p className="panel__loading" role="status">
            <Loader2 className="spin" aria-hidden="true" /> Cargando datos de {distrito}…
          </p>
        )}

        {error && (
          <div className="panel__error" role="alert">
            <p>No pudimos cargar los datos del panel.</p>
            <button type="button" className="btn btn--primary" onClick={cargar}>
              Reintentar
            </button>
          </div>
        )}

        {datos && totales && (
          <>
            {datos.demo && (
              <p className="demo-note">
                <Sparkles aria-hidden="true" />
                <span>
                  <strong>Modo demo:</strong> zonas y números de ejemplo, no son reales. Se reemplazarán con los
                  reportes de las familias cuando el backend esté listo.
                </span>
              </p>
            )}

            {/* Tarjetas de resumen */}
            <section className="pstats" aria-label="Resumen">
              <div className="pstat pstat--red">
                <AlertTriangle aria-hidden="true" />
                <span className="pstat__label">Zonas prioritarias</span>
                <strong className="pstat__value">{totales.prioritarias}</strong>
              </div>
              <div className="pstat pstat--amber">
                <Bug aria-hidden="true" />
                <span className="pstat__label">Criaderos reportados</span>
                <strong className="pstat__value">{totales.criaderos}</strong>
              </div>
              <div className="pstat pstat--green">
                <House aria-hidden="true" />
                <span className="pstat__label">Viviendas revisadas</span>
                <strong className="pstat__value">{totales.viviendas}</strong>
              </div>
              <div className="pstat pstat--blue">
                <CalendarCheck aria-hidden="true" />
                <span className="pstat__label">Visitas programadas</span>
                <strong className="pstat__value">{totales.visitas}</strong>
              </div>
            </section>

            <div className="pgrid">
              <div className="pgrid__col">
              {/* Mapa */}
              <section className="pcard pgrid__map" aria-labelledby="map-title">
                <h2 id="map-title" className="pcard__title">
                  Mapa de criaderos reportados
                </h2>
                <p className="pcard__hint">Mapa esquemático: las posiciones de las zonas son aproximadas.</p>
                <ZoneMap zonas={datos.zonas} seleccionada={seleccionada} onSelect={setSeleccionada} />
              </section>

              {/* Gráfico */}
              <section className="pcard pgrid__chart" aria-labelledby="chart-title">
                <h2 id="chart-title" className="pcard__title">
                  Criaderos reportados por semana{' '}
                  <span className="pcard__muted">(últimas {datos.periodoSemanas} semanas)</span>
                </h2>
                <ReportsChart semanas={datos.semanas} />
              </section>
              </div>

              <div className="pgrid__col">
              {/* Zonas a priorizar */}
              <section className="pcard pgrid__list" aria-labelledby="zones-title">
                <h2 id="zones-title" className="pcard__title">
                  Zonas a priorizar
                </h2>
                <ol className="zlist">
                  {datos.zonas.slice(0, 5).map((z, i) => {
                    const programada = visitas.includes(claveVisita(z))
                    return (
                      <li key={z.id}>
                        <button
                          type="button"
                          className={`zitem zitem--${z.nivel} ${seleccionada === z.id ? 'zitem--on' : ''}`}
                          onClick={() => setSeleccionada(z.id)}
                          aria-pressed={seleccionada === z.id}
                        >
                          <span className="zitem__rank">{i + 1}</span>
                          <span className="zitem__body">
                            <span className="zitem__name">{z.nombre}</span>
                            <span className="zitem__meta">
                              <b>{z.criaderos}</b> criaderos · {ETIQUETA_PRIORIDAD[z.nivel].replace('Prioridad ', '')}
                            </span>
                          </span>
                          {programada && (
                            <span className="zitem__visit" title="Visita programada">
                              <CalendarCheck aria-label="Visita programada" />
                            </span>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ol>

                {zonaSel && (
                  <div className="zdetail" style={{ ['--c' as string]: COLOR_PRIORIDAD[zonaSel.nivel] }}>
                    <p className="zdetail__title">{zonaSel.nombre}</p>
                    <dl className="zdetail__grid">
                      <div>
                        <dt>Criaderos</dt>
                        <dd>{zonaSel.criaderos}</dd>
                      </div>
                      <div>
                        <dt>Con agua visible</dt>
                        <dd>{zonaSel.conAgua}</dd>
                      </div>
                      <div>
                        <dt>Viviendas revisadas</dt>
                        <dd>{zonaSel.viviendasRevisadas}</dd>
                      </div>
                      <div>
                        <dt>Última visita</dt>
                        <dd>
                          {zonaSel.ultimaVisita
                            ? new Date(zonaSel.ultimaVisita).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })
                            : 'Sin visita'}
                        </dd>
                      </div>
                    </dl>
                    <button
                      type="button"
                      className={`btn ${visitas.includes(claveVisita(zonaSel)) ? 'btn--outline' : 'btn--primary'} zdetail__btn`}
                      onClick={() => toggleVisita(zonaSel)}
                    >
                      {visitas.includes(claveVisita(zonaSel)) ? (
                        <>
                          <CalendarCheck aria-hidden="true" /> Visita programada · quitar
                        </>
                      ) : (
                        <>
                          <CalendarPlus aria-hidden="true" /> Programar visita
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>

              {/* Acciones rápidas */}
              <section className="pcard pgrid__actions" aria-labelledby="actions-title">
                <h2 id="actions-title" className="pcard__title">
                  Acciones rápidas
                </h2>
                <button type="button" className="qaction" onClick={programarPrioritarias}>
                  <CalendarPlus aria-hidden="true" />
                  <span>
                    <strong>Programar visitas</strong>
                    <small>A todas las zonas de prioridad alta</small>
                  </span>
                </button>
                <button type="button" className="qaction" onClick={descargarCsv}>
                  <Download aria-hidden="true" />
                  <span>
                    <strong>Descargar reporte</strong>
                    <small>Archivo CSV para Excel</small>
                  </span>
                </button>
              </section>
              </div>
            </div>

            <div className="pextras">
              <CasosDistrito distrito={distrito} />
              <PublicarAviso />
            </div>
            <RevisionComunidad />
            <NotaPrivacidad />

            <p className="panel__source">
              Fuente: {datos.fuente} · Actualizado el{' '}
              {new Date(datos.actualizado).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}
            </p>
          </>
        )}
      </main>
    </div>
  )
}
