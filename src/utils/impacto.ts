/**
 * "Tu impacto": lo que la familia ya logró con la app.
 *
 * Se guarda en este navegador (localStorage), igual que el hogar y el progreso.
 *  - criaderos: total acumulado de criaderos eliminados (solo cuenta correcciones verificadas).
 *  - correcciones: galería antes/después, con miniaturas pequeñas para no llenar el almacenamiento.
 *
 * TODO: cuando haya backend, subir las fotos a Cloud Storage y los contadores a Firestore.
 */
import type { AmbienteId } from '../types'
import type { FotoPreparada } from './foto'
import { enviarImpacto } from '../services/comunidad'

const CLAVE = 'rikuy:impacto'
/** Máximo de pares antes/después que se guardan (los más antiguos se borran) */
export const MAX_CORRECCIONES = 12

export type Correccion = {
  id: string
  /** Fecha ISO de la verificación */
  fecha: string
  /** Nombre visible: "Cocina", "Techo y canaletas"… */
  lugar: string
  ambiente?: AmbienteId
  modo: 'casa' | 'inundacion'
  criaderos: number
  /** Objetos corregidos, ej. ["Balde con agua", "Llanta vieja"] */
  objetos: string[]
  /** Miniaturas en data URL (JPEG). Pueden faltar si no hubo espacio. */
  antes?: string
  despues?: string
}

export type Impacto = {
  criaderos: number
  correcciones: Correccion[]
}

const VACIO: Impacto = { criaderos: 0, correcciones: [] }

export function leerImpacto(): Impacto {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<Impacto> | null
    if (!d) return VACIO
    return {
      criaderos: typeof d.criaderos === 'number' && d.criaderos >= 0 ? d.criaderos : 0,
      correcciones: Array.isArray(d.correcciones) ? d.correcciones.slice(0, MAX_CORRECCIONES) : [],
    }
  } catch {
    return VACIO
  }
}

/** Guarda; si no hay espacio, borra fotos de las correcciones más antiguas y reintenta. */
function guardar(imp: Impacto) {
  const copia: Impacto = { criaderos: imp.criaderos, correcciones: imp.correcciones.map((c) => ({ ...c })) }
  for (let i = copia.correcciones.length; i >= 0; i--) {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(copia))
      return copia
    } catch {
      // Sin espacio: la corrección más antigua que aún tiene fotos se queda sin ellas
      const conFoto = [...copia.correcciones].reverse().find((c) => c.antes || c.despues)
      if (!conFoto) break
      delete conFoto.antes
      delete conFoto.despues
    }
  }
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ ...copia, correcciones: [] }))
  } catch {
    /* sin almacenamiento */
  }
  return copia
}

/** Miniatura JPEG pequeña (lado mayor 480 px) para la galería. */
export async function miniatura(foto: FotoPreparada, lado = 480, calidad = 0.72): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(foto.blob)
    const k = Math.min(1, lado / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k)
    c.height = Math.round(bmp.height * k)
    c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height)
    bmp.close()
    return c.toDataURL('image/jpeg', calidad)
  } catch {
    return undefined
  }
}

/** Registra una corrección verificada: suma criaderos y agrega el antes/después a la galería. */
export async function registrarCorreccion(datos: {
  lugar: string
  ambiente?: AmbienteId
  modo: 'casa' | 'inundacion'
  criaderos: number
  objetos: string[]
  antes?: FotoPreparada
  despues?: FotoPreparada
  ahora?: Date
}): Promise<Impacto> {
  const [antes, despues] = await Promise.all([
    datos.antes ? miniatura(datos.antes) : undefined,
    datos.despues ? miniatura(datos.despues) : undefined,
  ])
  const ahora = datos.ahora ?? new Date()
  const actual = leerImpacto()
  const nueva: Correccion = {
    id: `${ahora.getTime().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    fecha: ahora.toISOString(),
    lugar: datos.lugar,
    ambiente: datos.ambiente,
    modo: datos.modo,
    criaderos: Math.max(0, Math.round(datos.criaderos)),
    objetos: datos.objetos.slice(0, 6),
    antes,
    despues,
  }
  // Cifras de la comunidad: solo el número, sin fotos (no bloquea)
  enviarImpacto(nueva.criaderos)
  return guardar({
    criaderos: actual.criaderos + nueva.criaderos,
    correcciones: [nueva, ...actual.correcciones].slice(0, MAX_CORRECCIONES),
  })
}

/** Borra solo las fotos (los contadores se mantienen). */
export function borrarFotos(): Impacto {
  const actual = leerImpacto()
  return guardar({ criaderos: actual.criaderos, correcciones: [] })
}

export function borrarImpacto() {
  try {
    localStorage.removeItem(CLAVE)
  } catch {
    /* sin almacenamiento */
  }
}

/** Criaderos eliminados hoy (para el "+N hoy" del inicio). */
export function criaderosHoy(imp: Impacto, hoy = new Date()) {
  const mismoDia = (iso: string) => {
    const d = new Date(iso)
    return d.getFullYear() === hoy.getFullYear() && d.getMonth() === hoy.getMonth() && d.getDate() === hoy.getDate()
  }
  return imp.correcciones.filter((c) => mismoDia(c.fecha)).reduce((s, c) => s + c.criaderos, 0)
}
