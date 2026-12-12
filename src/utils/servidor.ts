/**
 * Sincronización del hogar con el backend de Rikuy v0.3.0.
 *
 * El backend guarda: perfil (alias), vivienda (tamaño del hogar) y ambientes.
 * Todavía NO guarda: distrito, niños/adultos mayores, estado de los ambientes ni el impacto;
 * eso sigue en este dispositivo.
 *
 * En 'rikuy:remoto' se recuerdan los ids del servidor para no crear duplicados.
 */
import { AMBIENTE_POR_ID } from '../data/ambientes'
import type { AmbienteId, Hogar } from '../types'
import { ApiError } from '../services/api'
import {
  actualizarHogar,
  archivarAmbiente,
  archivarHogar,
  crearAmbiente,
  crearHogar,
  crearPerfil,
  listarAmbientes,
  listarHogares,
  type AmbienteApi,
  type TipoAmbienteApi,
} from '../services/rikuy'

const CLAVE = 'rikuy:remoto'

export type Remoto = {
  /** Usuario de Firebase dueño de estos datos */
  uid: string
  homeId: string | null
  rooms: Partial<Record<AmbienteId, string>>
  /** Hay cambios locales que no llegaron al servidor */
  pendiente?: boolean
}

export function leerRemoto(): Remoto | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Remoto | null
    return d && typeof d.uid === 'string' ? d : null
  } catch {
    return null
  }
}

function guardarRemoto(r: Remoto) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(r))
  } catch {
    /* sin almacenamiento */
  }
}

export function borrarRemoto() {
  try {
    localStorage.removeItem(CLAVE)
  } catch {
    /* sin almacenamiento */
  }
}

/** Cómo se guarda cada ambiente de la app en el backend (room_type). */
const TIPO: Record<AmbienteId, TipoAmbienteApi> = {
  patio: 'patio',
  azotea: 'rooftop',
  cocina: 'kitchen',
  bano: 'bathroom',
  lavanderia: 'laundry',
  jardin: 'garden',
  cochera: 'other',
  deposito: 'other',
}

function normalizar(t: string) {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

/** Reconoce un ambiente del backend: por tipo y, si es "other", por nombre. */
function ambienteDesdeApi(r: AmbienteApi): AmbienteId | null {
  const porNombre = (Object.keys(TIPO) as AmbienteId[]).find(
    (id) => normalizar(AMBIENTE_POR_ID[id].nombre) === normalizar(r.name),
  )
  if (porNombre) return porNombre
  if (r.room_type === 'other' || r.room_type === 'water_storage') return null
  return (Object.keys(TIPO) as AmbienteId[]).find((id) => TIPO[id] === r.room_type) ?? null
}

/** Lee la vivienda activa del usuario y sus ambientes. */
async function cargarHogar(uid: string): Promise<{ remoto: Remoto; personas: number | null } | null> {
  const pag = await listarHogares()
  const casa = pag.items.find((h) => h.status === 'active')
  if (!casa) return null
  const rooms: Partial<Record<AmbienteId, string>> = {}
  for (const r of await listarAmbientes(casa.id)) {
    const id = ambienteDesdeApi(r)
    if (id && !rooms[id]) rooms[id] = r.id
  }
  return { remoto: { uid, homeId: casa.id, rooms }, personas: casa.household_size }
}

export type DatosServidor = {
  nombre: string
  /** Hogar guardado en el servidor (sin distrito: ese dato sigue en el dispositivo) */
  hogar: { ambientes: AmbienteId[]; personas: number | null } | null
  /** El usuario es otro distinto al que tenía datos en este dispositivo */
  otroUsuario: boolean
}

/**
 * Al iniciar sesión o crear la cuenta: asegura el perfil y trae la vivienda guardada.
 * `nombre`: el que escribió al registrarse, o uno sacado del correo.
 */
export async function entrarAlServidor(uid: string, nombre: string): Promise<DatosServidor> {
  const anterior = leerRemoto()
  const otroUsuario = !!anterior && anterior.uid !== uid

  // POST es idempotente: crea el perfil la primera vez y, si ya existe, lo devuelve tal cual
  const alias = (await crearPerfil(nombre.trim().slice(0, 100) || 'Vecino')).display_name

  const casa = await cargarHogar(uid)
  // Cambios locales del mismo usuario sin subir: se respetan y se suben después
  const pendiente = !otroUsuario && anterior?.pendiente
  guardarRemoto(casa ? { ...casa.remoto, pendiente } : { uid, homeId: null, rooms: {}, pendiente })

  return {
    nombre: alias,
    hogar: casa
      ? { ambientes: (Object.keys(casa.remoto.rooms) as AmbienteId[]), personas: casa.personas }
      : null,
    otroUsuario,
  }
}

let cola: Promise<void> = Promise.resolve()

/** Espera a que terminen las subidas del hogar en curso (sin fallar si alguna falló). */
export function esperarSincronizacion(): Promise<void> {
  return cola
}

/**
 * Sube el hogar al servidor: crea la vivienda la primera vez y luego agrega o archiva ambientes.
 * Las subidas van en fila, una tras otra, para no crear la vivienda dos veces.
 */
export function sincronizarHogar(uid: string, hogar: Hogar): Promise<void> {
  const tarea = cola.then(() => subir(uid, hogar))
  cola = tarea.catch(() => {})
  return tarea
}

async function subir(uid: string, hogar: Hogar): Promise<void> {
  let r = leerRemoto()
  if (!r || r.uid !== uid) r = { uid, homeId: null, rooms: {} }
  guardarRemoto({ ...r, pendiente: true })

  // Sin id guardado: puede que la vivienda ya exista (otro dispositivo); se reutiliza
  if (!r.homeId) {
    const casa = await cargarHogar(uid)
    if (casa) r = { ...casa.remoto }
  }
  if (!r.homeId) {
    const nueva = await crearHogar({ name: 'Mi casa', housing_type: 'house', household_size: hogar.personas })
    r = { uid, homeId: nueva.id, rooms: {} }
  } else {
    await actualizarHogar(r.homeId, { household_size: hogar.personas })
  }
  guardarRemoto({ ...r, pendiente: true })

  const homeId = r.homeId!
  const rooms = { ...r.rooms }
  for (const id of hogar.ambientes) {
    if (rooms[id]) continue
    const creado = await crearAmbiente(homeId, AMBIENTE_POR_ID[id].nombre, TIPO[id])
    rooms[id] = creado.id
    guardarRemoto({ uid, homeId, rooms, pendiente: true })
  }
  for (const id of Object.keys(rooms) as AmbienteId[]) {
    if (hogar.ambientes.includes(id)) continue
    try {
      await archivarAmbiente(homeId, rooms[id]!)
    } catch (e) {
      if (!(e instanceof ApiError && e.codigo === 'room_not_found')) throw e
    }
    delete rooms[id]
    guardarRemoto({ uid, homeId, rooms, pendiente: true })
  }
  guardarRemoto({ uid, homeId, rooms, pendiente: false })
}

/** "Borrar mis datos": archiva la vivienda en el servidor (el backend borra también su ubicación). */
export async function archivarHogarRemoto(): Promise<void> {
  const r = leerRemoto()
  if (r?.homeId) {
    try {
      await archivarHogar(r.homeId)
    } catch (e) {
      if (!(e instanceof ApiError && e.codigo === 'home_not_found')) throw e
    }
  }
  borrarRemoto()
}
