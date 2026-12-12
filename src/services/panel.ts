/**
 * Datos del Panel para la comunidad (lado del frontend).
 *
 *  - Si VITE_PANEL_URL está definida → GET a ese endpoint del backend (ver docs/CONTRATO_PANEL.md).
 *  - Si no                           → MODO DEMO con datos de ejemplo (la pantalla lo indica).
 */

export type NivelPrioridad = 'alta' | 'media' | 'baja'

export type ZonaPanel = {
  id: string
  nombre: string
  /** Criaderos reportados por las familias en el periodo */
  criaderos: number
  /** De esos, cuántos tenían agua visible */
  conAgua: number
  viviendasRevisadas: number
  /** Fecha ISO de la última visita del promotor, si hubo */
  ultimaVisita: string | null
  /** Posición en el mapa esquemático (0 a 100). Opcional. */
  x?: number
  y?: number
  /** Calculado en el frontend si el backend no lo envía */
  nivel: NivelPrioridad
}

export type SemanaPanel = { etiqueta: string; reportes: number }

export type DatosPanel = {
  distrito: string
  periodoSemanas: number
  zonas: ZonaPanel[]
  semanas: SemanaPanel[]
  actualizado: string
  fuente: string
  demo: boolean
}

export const DISTRITOS_PANEL = ['Piura', 'Castilla', 'Veintiséis de Octubre']

const env = (import.meta.env ?? {}) as ImportMetaEnv
const PANEL_URL = env.VITE_PANEL_URL as string | undefined

export const MODO_PANEL: 'backend' | 'demo' = PANEL_URL ? 'backend' : 'demo'

/** Puntaje de prioridad: pesa el doble lo que tiene agua visible. */
export function puntaje(z: Pick<ZonaPanel, 'criaderos' | 'conAgua'>) {
  return z.conAgua * 2 + Math.max(0, z.criaderos - z.conAgua)
}

/** Ordena por prioridad y asigna nivel relativo al máximo del periodo. */
export function priorizar(zonas: Omit<ZonaPanel, 'nivel'>[] | ZonaPanel[]): ZonaPanel[] {
  const max = Math.max(1, ...zonas.map(puntaje))
  return [...zonas]
    .sort((a, b) => puntaje(b) - puntaje(a))
    .map((z) => {
      const r = puntaje(z) / max
      const nivelCalculado: NivelPrioridad = r >= 0.66 ? 'alta' : r >= 0.33 ? 'media' : 'baja'
      const nivel = 'nivel' in z && (['alta', 'media', 'baja'] as const).includes(z.nivel) ? z.nivel : nivelCalculado
      return { ...z, nivel }
    })
}

/** Valida la respuesta del backend. */
export function validarPanel(data: unknown, distrito: string, semanas: number): DatosPanel {
  const d = (data ?? {}) as Record<string, unknown>
  const num = (v: unknown, def = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : def)
  const zonas = (Array.isArray(d.zonas) ? d.zonas : []).map((z, i) => {
    const o = (z ?? {}) as Record<string, unknown>
    return {
      id: typeof o.id === 'string' ? o.id : `z${i + 1}`,
      nombre: String(o.nombre ?? `Zona ${i + 1}`).slice(0, 60),
      criaderos: num(o.criaderos),
      conAgua: num(o.conAgua),
      viviendasRevisadas: num(o.viviendasRevisadas),
      ultimaVisita: typeof o.ultimaVisita === 'string' ? o.ultimaVisita : null,
      x: typeof o.x === 'number' ? Math.min(100, Math.max(0, o.x)) : undefined,
      y: typeof o.y === 'number' ? Math.min(100, Math.max(0, o.y)) : undefined,
    }
  })
  const listaSemanas = (Array.isArray(d.semanas) ? d.semanas : []).map((s, i) => {
    const o = (s ?? {}) as Record<string, unknown>
    return { etiqueta: String(o.etiqueta ?? `Sem ${i + 1}`), reportes: num(o.reportes) }
  })
  return {
    distrito: typeof d.distrito === 'string' ? d.distrito : distrito,
    periodoSemanas: num(d.periodoSemanas, semanas),
    zonas: priorizar(zonas),
    semanas: listaSemanas,
    actualizado: typeof d.actualizado === 'string' ? d.actualizado : new Date().toISOString(),
    fuente: typeof d.fuente === 'string' ? d.fuente : 'Reportes de Rikuy',
    demo: false,
  }
}

async function pedirBackend(distrito: string, semanas: number): Promise<DatosPanel> {
  const params = new URLSearchParams({ distrito, semanas: String(semanas) })
  const res = await fetch(`${PANEL_URL}?${params}`)
  if (!res.ok) throw new Error(`Error ${res.status} del servidor`)
  return validarPanel(await res.json(), distrito, semanas)
}

/** Generador pseudoaleatorio con semilla: los datos de ejemplo no cambian al recargar. */
function semilla(texto: string) {
  let h = 2166136261
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

const SECTORES = [
  { nombre: 'Sector 1 · Norte', x: 30, y: 22 },
  { nombre: 'Sector 2 · Mercado', x: 55, y: 35 },
  { nombre: 'Sector 3 · Las Lomas', x: 78, y: 20 },
  { nombre: 'Sector 4 · Ribera', x: 18, y: 55 },
  { nombre: 'Sector 5 · Centro', x: 46, y: 62 },
  { nombre: 'Sector 6 · Sur', x: 70, y: 70 },
  { nombre: 'Sector 7 · Parque', x: 88, y: 48 },
  { nombre: 'Sector 8 · Colegio', x: 34, y: 84 },
]

/** Datos de ejemplo. NO son reales. */
async function panelDemo(distrito: string, semanas: number): Promise<DatosPanel> {
  await new Promise((r) => setTimeout(r, 500))
  const rnd = semilla(`${distrito}-${semanas}`)
  const factor = semanas / 4
  const zonas = SECTORES.map((s, i) => {
    const criaderos = Math.round((4 + rnd() * 26) * factor)
    return {
      id: `z${i + 1}`,
      nombre: s.nombre,
      criaderos,
      conAgua: Math.round(criaderos * (0.25 + rnd() * 0.5)),
      viviendasRevisadas: Math.round((12 + rnd() * 50) * factor),
      ultimaVisita: rnd() > 0.45 ? new Date(Date.now() - Math.round(rnd() * 20) * 86_400_000).toISOString() : null,
      x: s.x,
      y: s.y,
    }
  })
  // Reparte el total de criaderos entre las semanas, con tendencia a subir
  const total = zonas.reduce((s, z) => s + z.criaderos, 0)
  let base = 1
  const pesos = Array.from({ length: semanas }, () => (base = base * (1.05 + rnd() * 0.3)))
  const sumaPesos = pesos.reduce((a, b) => a + b, 0)
  const listaSemanas = pesos.map((p, i) => ({ etiqueta: `Sem ${i + 1}`, reportes: Math.round((p / sumaPesos) * total) }))
  return {
    distrito,
    periodoSemanas: semanas,
    zonas: priorizar(zonas),
    semanas: listaSemanas,
    actualizado: new Date().toISOString(),
    fuente: 'Datos de ejemplo',
    demo: true,
  }
}

export async function obtenerPanel(distrito: string, semanas: number): Promise<DatosPanel> {
  return MODO_PANEL === 'backend' ? pedirBackend(distrito, semanas) : panelDemo(distrito, semanas)
}
