/**
 * Servicio de análisis de fotos (lado del frontend).
 *
 * El frontend NO llama al modelo directamente: le envía la foto al backend del equipo
 * y muestra lo que este responda. El formato acordado está en docs/CONTRATO_ANALISIS.md.
 *
 *  - Con una inspección registrada en el backend de Rikuy → POST /api/inspections/{id}/analyze (Gemini).
 *  - Si VITE_ANALISIS_URL está definida → POST a ese endpoint (contrato antiguo).
 *  - Si no                              → MODO DEMO con un resultado de ejemplo (la pantalla lo indica).
 */
import { analizarEnServidor, verificarEnServidor, type AnalisisApi } from './rikuy'

export type EstadoHallazgo = 'con_agua' | 'destapado' | 'incierto'

export type Hallazgo = {
  id: string
  /** Qué es, en palabras simples: "balde azul", "llanta" */
  objeto: string
  estado: EstadoHallazgo
  /** Por qué lo marcó, en una frase */
  explicacion: string
  /** Caja [ymin, xmin, ymax, xmax] normalizada de 0 a 1000. Puede no venir. */
  caja?: [number, number, number, number]
}

export type ResultadoAnalisis = {
  hallazgos: Hallazgo[]
  resumen: string
  /** Nombre del modelo que usó el backend, ej. "gemma-3-27b-it" */
  modelo: string
  demo: boolean
}

const env = (import.meta.env ?? {}) as ImportMetaEnv
const ANALISIS_URL = env.VITE_ANALISIS_URL as string | undefined

export const MODO_ANALISIS: 'backend' | 'demo' = ANALISIS_URL ? 'backend' : 'demo'

const ESTADOS: EstadoHallazgo[] = ['con_agua', 'destapado', 'incierto']

/** Valida la respuesta del backend para que la pantalla nunca se rompa con datos raros. */
export function validarRespuesta(data: unknown): ResultadoAnalisis {
  const d = (data ?? {}) as { hallazgos?: unknown[]; resumen?: unknown; modelo?: unknown }

  const hallazgos: Hallazgo[] = (Array.isArray(d.hallazgos) ? d.hallazgos : []).slice(0, 6).map((h, i) => {
    const o = (h ?? {}) as Record<string, unknown>
    return {
      id: typeof o.id === 'string' ? o.id : `h${i + 1}`,
      objeto: String(o.objeto ?? 'Recipiente').slice(0, 60),
      estado: ESTADOS.includes(o.estado as EstadoHallazgo) ? (o.estado as EstadoHallazgo) : 'incierto',
      explicacion: String(o.explicacion ?? '').slice(0, 200),
      caja: validarCaja(o.caja),
    }
  })

  return {
    hallazgos,
    resumen: typeof d.resumen === 'string' ? d.resumen : '',
    modelo: typeof d.modelo === 'string' ? d.modelo : 'desconocido',
    demo: false,
  }
}

function validarCaja(c: unknown): Hallazgo['caja'] {
  if (!Array.isArray(c) || c.length !== 4 || !c.every((n) => typeof n === 'number')) return undefined
  const [y1, x1, y2, x2] = (c as number[]).map((n) => Math.max(0, Math.min(1000, n)))
  if (y2 - y1 < 20 || x2 - x1 < 20) return undefined
  return [y1, x1, y2, x2]
}

/**
 * "inspeccion": primera foto de un ambiente.
 * "inundacion": primera foto después de lluvias fuertes o una inundación.
 * "verificacion": foto después de corregir.
 */
export type Contexto = 'inspeccion' | 'inundacion' | 'verificacion'

/** Envía la foto al backend del equipo. */
async function llamarBackend(base64: string, ambiente: string, contexto: Contexto): Promise<ResultadoAnalisis> {
  const res = await fetch(ANALISIS_URL!, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imagenBase64: base64, ambiente, contexto }),
  })
  if (!res.ok) throw new Error(`Error ${res.status} del servidor`)
  return validarRespuesta(await res.json())
}

/** Resultado de ejemplo para avanzar sin backend. Las cajas NO corresponden a la foto real. */
async function resultadoDemo(ambiente: string, contexto: Contexto): Promise<ResultadoAnalisis> {
  await new Promise((r) => setTimeout(r, 2200))
  if (contexto === 'verificacion') {
    // En la demo, la foto de verificación siempre sale corregida
    return {
      hallazgos: [],
      resumen: 'Ya no se ven recipientes con agua ni destapados.',
      modelo: 'demo',
      demo: true,
    }
  }
  if (contexto === 'inundacion') {
    return {
      hallazgos: [
        {
          id: 'h1',
          objeto: 'Charco de agua estancada',
          estado: 'con_agua',
          explicacion: 'Quedó agua de lluvia acumulada en el piso.',
          caja: [700, 80, 990, 640],
        },
        {
          id: 'h2',
          objeto: 'Balde con agua de lluvia',
          estado: 'con_agua',
          explicacion: 'Está destapado y se llenó con la lluvia.',
          caja: [330, 120, 980, 560],
        },
        {
          id: 'h3',
          objeto: 'Desagüe',
          estado: 'incierto',
          explicacion: 'No se ve si está tapado con hojas o basura.',
        },
      ],
      resumen: 'Quedó agua estancada que puede convertirse en criadero del zancudo.',
      modelo: 'demo',
      demo: true,
    }
  }
  return {
    hallazgos: [
      {
        id: 'h1',
        objeto: 'Balde azul',
        estado: 'con_agua',
        explicacion: 'Se ve agua dentro y no tiene tapa.',
        caja: [330, 120, 980, 560],
      },
      {
        id: 'h2',
        objeto: 'Balde blanco',
        estado: 'destapado',
        explicacion: 'Está boca arriba y podría juntar agua de lluvia o de limpieza.',
        caja: [560, 600, 960, 900],
      },
    ],
    resumen: `En tu ${ambiente.toLowerCase()} hay un recipiente con agua que puede ser criadero del zancudo.`,
    modelo: 'demo',
    demo: true,
  }
}

const ESTADO_API: Record<AnalisisApi['findings'][number]['status'], EstadoHallazgo> = {
  with_water: 'con_agua',
  uncovered: 'destapado',
  uncertain: 'incierto',
}

/** Convierte la respuesta del backend de Rikuy al formato de la pantalla. */
function desdeApi(r: AnalisisApi): ResultadoAnalisis {
  return {
    hallazgos: (r.findings ?? []).slice(0, 6).map((f, i) => ({
      id: f.id || `h${i + 1}`,
      objeto: String(f.object ?? 'Recipiente').slice(0, 60),
      estado: ESTADO_API[f.status] ?? 'incierto',
      explicacion: String(f.explanation ?? '').slice(0, 200),
      caja: validarCaja(f.box),
    })),
    resumen: r.summary ?? '',
    modelo: r.model || 'desconocido',
    demo: !r.ai_generated,
  }
}

/**
 * Analiza una foto. Con `inspeccionId` (inspección abierta en el servidor) la analiza Gemini en el backend.
 */
export async function analizarFoto(
  base64: string,
  ambiente: string,
  contexto: Contexto = 'inspeccion',
  inspeccionId?: string | null,
): Promise<ResultadoAnalisis> {
  if (inspeccionId && contexto !== 'verificacion') {
    return desdeApi(await analizarEnServidor(inspeccionId, base64, contexto === 'inundacion' ? 'flood' : 'inspection'))
  }
  return MODO_ANALISIS === 'backend'
    ? llamarBackend(base64, ambiente, contexto)
    : resultadoDemo(ambiente, contexto)
}

/**
 * Verifica una corrección comparando la foto de antes con la de después.
 * En el servidor, un resultado dudoso nunca se da por corregido.
 */
export async function verificarCorreccion(
  antesBase64: string,
  despuesBase64: string,
  ambiente: string,
  inspeccionId?: string | null,
): Promise<ResultadoAnalisis> {
  if (!inspeccionId) return analizarFoto(despuesBase64, ambiente, 'verificacion')
  const r = await verificarEnServidor(inspeccionId, antesBase64, despuesBase64)
  const resultado = desdeApi(r)
  const pendientes = resultado.hallazgos.filter((h) => h.estado !== 'incierto').length
  // Si el veredicto no es "corregido" pero no vino ningún hallazgo, se agrega uno para que la pantalla no lo dé por bueno
  if (r.result === 'not_corrected' && pendientes === 0) {
    resultado.hallazgos.push({ id: 'v1', objeto: 'Recipiente', estado: 'con_agua', explicacion: resultado.resumen.slice(0, 200) })
  } else if (r.result === 'needs_review' && resultado.hallazgos.length === 0) {
    resultado.hallazgos.push({ id: 'v1', objeto: 'Revisa de cerca', estado: 'incierto', explicacion: resultado.resumen.slice(0, 200) })
  }
  return resultado
}

/** Nombre amigable del modelo para mostrar en pantalla. */
export function nombreModelo(modelo: string) {
  if (modelo === 'demo') return 'Modo demo'
  if (modelo.startsWith('gemma')) return 'Gemma'
  if (modelo.startsWith('gemini')) return 'Gemini'
  return modelo
}
