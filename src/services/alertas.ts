/**
 * Alertas de la zona (lado del frontend).
 *
 * El frontend pide al backend la situación del dengue en el distrito de la familia.
 * El formato acordado está en docs/CONTRATO_ALERTAS.md.
 *
 *  - Si VITE_ALERTAS_URL está definida → GET a ese endpoint del backend.
 *  - Si no                             → MODO DEMO con datos de ejemplo (la pantalla lo indica).
 */
import type { Distrito, NivelRiesgo } from '../types'

export type AlertaZona = {
  distrito: string
  riesgo: NivelRiesgo
  /** Cambio de casos respecto al periodo anterior, en %. Ej.: 32 = subió 32 %. */
  cambioPorcentaje: number | null
  /** Días que abarca el cambio (ej. 7 = últimos 7 días) */
  periodoDias: number
  /** Casos en el periodo, si el backend los tiene */
  casosPeriodo: number | null
  /** Fecha ISO de los datos */
  actualizado: string
  /** De dónde salen los datos, para mostrarlo en pantalla */
  fuente: string
  demo: boolean
}

const env = (import.meta.env ?? {}) as ImportMetaEnv
const ALERTAS_URL = env.VITE_ALERTAS_URL as string | undefined

export const MODO_ALERTAS: 'backend' | 'demo' = ALERTAS_URL ? 'backend' : 'demo'

const RIESGOS: NivelRiesgo[] = ['bajo', 'medio', 'alto']

/** Valida la respuesta del backend para que la pantalla nunca se rompa con datos raros. */
export function validarAlerta(data: unknown, distrito: Distrito): AlertaZona {
  const d = (data ?? {}) as Record<string, unknown>
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
  return {
    distrito: typeof d.distrito === 'string' ? d.distrito : distrito.nombre,
    riesgo: RIESGOS.includes(d.riesgo as NivelRiesgo) ? (d.riesgo as NivelRiesgo) : distrito.riesgo,
    cambioPorcentaje: num(d.cambioPorcentaje),
    periodoDias: num(d.periodoDias) ?? 7,
    casosPeriodo: num(d.casosPeriodo),
    actualizado: typeof d.actualizado === 'string' ? d.actualizado : new Date().toISOString(),
    fuente: typeof d.fuente === 'string' ? d.fuente : 'CDC-Minsa',
    demo: false,
  }
}

async function pedirBackend(distrito: Distrito): Promise<AlertaZona> {
  const params = new URLSearchParams({
    distrito: distrito.nombre,
    provincia: distrito.provincia,
    departamento: distrito.departamento,
  })
  const res = await fetch(`${ALERTAS_URL}?${params}`)
  if (!res.ok) throw new Error(`Error ${res.status} del servidor`)
  return validarAlerta(await res.json(), distrito)
}

/** Datos de ejemplo según el riesgo del distrito. NO son reales. */
async function alertaDemo(distrito: Distrito): Promise<AlertaZona> {
  await new Promise((r) => setTimeout(r, 500))
  const cambio: Record<NivelRiesgo, number> = { alto: 32, medio: 8, bajo: -5 }
  return {
    distrito: distrito.nombre,
    riesgo: distrito.riesgo,
    cambioPorcentaje: cambio[distrito.riesgo],
    periodoDias: 7,
    casosPeriodo: null,
    actualizado: new Date().toISOString(),
    fuente: 'Datos de ejemplo',
    demo: true,
  }
}

export async function obtenerAlerta(distrito: Distrito): Promise<AlertaZona> {
  return MODO_ALERTAS === 'backend' ? pedirBackend(distrito) : alertaDemo(distrito)
}

/** ¿Hay que llamar la atención de la familia? (riesgo alto, o casos subiendo con riesgo medio) */
export function esAlertaActiva(a: Pick<AlertaZona, 'riesgo' | 'cambioPorcentaje'>) {
  return a.riesgo === 'alto' || (a.riesgo === 'medio' && (a.cambioPorcentaje ?? 0) > 0)
}
