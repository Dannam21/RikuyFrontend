/**
 * Comunidad Rikuy (demo): publicaciones propias, avisos publicados desde el panel y recordatorios.
 * Todo se guarda en este dispositivo (localStorage) hasta que el backend tenga estas rutas.
 */
import { PROHIBIDO } from './mision'
import { api, ApiError } from './api'
import { CONECTADO, usuarioActual } from './firebase'
import type { Distrito } from '../types'
import type { Aviso, Publicacion, TipoAviso } from '../data/comunidad'
import { TITULO_AVISO } from '../data/comunidad'

const K_PUBLICACIONES = 'rikuy:comunidad:publicaciones'
const K_AVISOS = 'rikuy:comunidad:avisos'
const K_RECORDATORIOS = 'rikuy:comunidad:recordatorios'
const K_ME_GUSTA = 'rikuy:comunidad:megusta'

function leer<T>(k: string, porDefecto: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? 'null') as T | null
    return v ?? porDefecto
  } catch {
    return porDefecto
  }
}

function guardar(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* sin almacenamiento */
  }
}

/** Habla de síntomas, medicamentos, remedios o repelentes "naturales": se muestra una nota fija. */
const SENSIBLE = /remedio|repelente|citronela|\bcura\b|curar|tratamiento|s[ií]ntoma|fiebre|natural|hierba|infusi[oó]n|vacuna|t[eé] de|aceite esencial/i
export function esSensible(texto: string) {
  return PROHIBIDO.test(texto) || SENSIBLE.test(texto)
}

/* ---------- Publicaciones propias ---------- */
export function leerPublicaciones(): Publicacion[] {
  return leer<Publicacion[]>(K_PUBLICACIONES, [])
}

export function publicar(texto: string, autor: string): Publicacion[] {
  const p: Publicacion = {
    id: `yo-${Date.now().toString(36)}`,
    autor,
    hace: new Date().toISOString(),
    texto: texto.trim().slice(0, 500),
    meGusta: 0,
    comentarios: 0,
    propia: true,
  }
  const lista = [p, ...leerPublicaciones()].slice(0, 30)
  guardar(K_PUBLICACIONES, lista)
  return lista
}

export function borrarPublicacion(id: string): Publicacion[] {
  const lista = leerPublicaciones().filter((p) => p.id !== id)
  guardar(K_PUBLICACIONES, lista)
  return lista
}

/* ---------- Me gusta ---------- */
export function leerMeGusta(): string[] {
  return leer<string[]>(K_ME_GUSTA, [])
}
export function alternarMeGusta(id: string): string[] {
  const set = new Set(leerMeGusta())
  if (set.has(id)) set.delete(id)
  else set.add(id)
  const lista = [...set]
  guardar(K_ME_GUSTA, lista)
  return lista
}

/* ---------- Avisos publicados desde el panel de la municipalidad (demo) ---------- */
export function leerAvisosPublicados(): Aviso[] {
  return leer<Aviso[]>(K_AVISOS, [])
}

export function publicarAviso(datos: { tipo: TipoAviso; fecha: string; lugar: string; texto: string }): Aviso[] {
  const a: Aviso = {
    id: `mun-${Date.now().toString(36)}`,
    tipo: datos.tipo,
    titulo: TITULO_AVISO[datos.tipo],
    fecha: datos.fecha,
    lugar: datos.lugar.trim().slice(0, 80),
    texto: datos.texto.trim().slice(0, 300),
    demo: true,
  }
  const lista = [a, ...leerAvisosPublicados()].slice(0, 20)
  guardar(K_AVISOS, lista)
  return lista
}

export function borrarAviso(id: string): Aviso[] {
  const lista = leerAvisosPublicados().filter((a) => a.id !== id)
  guardar(K_AVISOS, lista)
  return lista
}

/* ---------- Recordatorios ---------- */
export function leerRecordatorios(): string[] {
  return leer<string[]>(K_RECORDATORIOS, [])
}
export function alternarRecordatorio(id: string): string[] {
  const set = new Set(leerRecordatorios())
  if (set.has(id)) set.delete(id)
  else set.add(id)
  const lista = [...set]
  guardar(K_RECORDATORIOS, lista)
  return lista
}

/** "hace 5 min" a partir de una fecha ISO; si ya es texto, lo devuelve tal cual. */
export function haceCuanto(valor: string, ahora = Date.now()) {
  const t = Date.parse(valor)
  if (Number.isNaN(t)) return valor
  const min = Math.max(0, Math.round((ahora - t) / 60000))
  if (min < 1) return 'ahora'
  if (min < 60) return `hace ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ayer' : `hace ${d} días`
}

/** "sáb. 19 dic." a partir de una fecha ISO (día). */
export function fechaCorta(iso: string) {
  const t = Date.parse(iso.length === 10 ? `${iso}T12:00:00` : iso)
  if (Number.isNaN(t)) return iso
  return new Date(t).toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function iniciales(nombre: string) {
  const partes = nombre
    .replace(/^vecin[oa]\s+/i, '')
    .split(/[\s.]+/)
    .filter(Boolean)
  return (partes[0]?.[0] ?? 'R').toUpperCase() + (partes[1]?.[0] ?? '').toUpperCase()
}

/* =====================================================================
 * Backend real: /api/community/* (requiere sesión de Firebase)
 * ===================================================================== */

export const conServidor = () => CONECTADO && !!usuarioActual()

export type EstadoPub = 'published' | 'pending' | 'rejected'
export type PostApi = {
  id: string
  kind: 'tip' | 'post'
  title: string | null
  text: string
  author_alias: string
  created_at: string
  likes: number
  liked_by_me: boolean
  comments: number
  flags: 'health_note'[]
  status: EstadoPub
  mine: boolean
}
export type ComentarioApi = {
  id: string
  post_id: string
  text: string
  author_alias: string
  created_at: string
  flags: 'health_note'[]
  status: EstadoPub
  mine: boolean
}
export type AvisoApi = {
  id: string
  ubigeo: string
  type: 'cleanup' | 'fumigation' | 'brigade' | 'other'
  date: string
  sector: string
  text: string
  author_alias: string
  created_at: string
}
export type CifrasApi = {
  members: number | null
  posts: number | null
  homes_with_clean_room: number | null
  criaderos_eliminados: number | null
  updated_at: string | null
}
export type MembresiaApi = { member: boolean; role: string; can_moderate: boolean; moderation_ubigeo: string | null }
export type PendienteApi = {
  id: string
  type: 'post' | 'comment'
  kind: 'tip' | 'post' | null
  title: string | null
  text: string
  author_alias: string
  created_at: string
  flags: 'health_note'[]
  ubigeo: string | null
  ai_reason: string | null
}

const P = { privada: true } as const
/** La moderación con Gemma tarda unos segundos */
const MS_MODERACION = 45000

export const MENSAJE_RECHAZO = 'Tu publicación menciona medicamentos o datos personales; edítala'

/** Mensaje claro para los errores al publicar. */
export function errorAlPublicar(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.codigo === 'content_not_allowed') return MENSAJE_RECHAZO
    if (e.codigo === 'rate_limited') return 'Llegaste al límite de publicaciones de hoy. Vuelve mañana.'
  }
  return 'No pudimos publicar. Revisa tu conexión e inténtalo otra vez.'
}

export const listarPosts = (kind: 'tip' | 'post', ubigeo?: string | null) =>
  api<{ items: PostApi[]; next_cursor: string | null }>(
    `/api/community/posts?kind=${kind}&limit=20${ubigeo ? `&ubigeo=${ubigeo}` : ''}`,
    P,
  )
export const crearPost = (cuerpo: { kind: 'tip' | 'post'; title?: string; text: string; ubigeo?: string | null }) =>
  api<PostApi>('/api/community/posts', {
    ...P,
    metodo: 'POST',
    cuerpo: Object.fromEntries(Object.entries(cuerpo).filter(([, v]) => v != null && v !== '')),
    ms: MS_MODERACION,
  })
export const darLike = (id: string) =>
  api<{ likes: number; liked: boolean }>(`/api/community/posts/${id}/like`, { ...P, metodo: 'POST', cuerpo: {} })
export const borrarPost = (id: string) => api<void>(`/api/community/posts/${id}`, { ...P, metodo: 'DELETE' })
export const listarComentarios = (id: string) => api<ComentarioApi[]>(`/api/community/posts/${id}/comments`, P)
export const comentar = (id: string, text: string) =>
  api<ComentarioApi>(`/api/community/posts/${id}/comments`, { ...P, metodo: 'POST', cuerpo: { text }, ms: MS_MODERACION })
export const borrarComentario = (id: string) => api<void>(`/api/community/comments/${id}`, { ...P, metodo: 'DELETE' })
export const listarAvisos = (ubigeo: string) => api<AvisoApi[]>(`/api/community/notices?ubigeo=${ubigeo}`, P)
export const crearAviso = (cuerpo: { ubigeo: string; type: AvisoApi['type']; date: string; sector: string; text: string }) =>
  api<AvisoApi>('/api/community/notices', { ...P, metodo: 'POST', cuerpo })
export const leerCifras = (ubigeo?: string | null) =>
  api<CifrasApi>(`/api/community/stats${ubigeo ? `?ubigeo=${ubigeo}` : ''}`, P)
export const miMembresia = () => api<MembresiaApi>('/api/community/me', P)
export const unirme = (ubigeo?: string | null) =>
  api<MembresiaApi>('/api/community/join', { ...P, metodo: 'POST', cuerpo: ubigeo ? { ubigeo } : {} })
export const colaModeracion = (ubigeo?: string | null) =>
  api<{ items: PendienteApi[] }>(`/api/community/moderation${ubigeo ? `?ubigeo=${ubigeo}` : ''}`, P)
export const revisar = (tipo: 'post' | 'comment', id: string, decision: 'approve' | 'reject') =>
  api<void>(`/api/community/moderation/${tipo}/${id}`, { ...P, metodo: 'POST', cuerpo: { decision } })

/** Ubigeo ya resuelto del hogar guardado en este dispositivo (sin pedir nada al servidor). */
export function ubigeoGuardado(): string | null {
  const hogar = leer<{ distrito?: Distrito } | null>('rikuy:hogar', null)
  if (!hogar?.distrito) return null
  return leer<string | null>(`rikuy:ubigeo:${plano(hogar.distrito.nombre)}|${plano(hogar.distrito.provincia)}`, null)
}

/** Suma el impacto a las cifras de la comunidad (solo números). No bloquea la interfaz. */
export function enviarImpacto(criaderos: number, ubigeo: string | null = ubigeoGuardado()) {
  if (!conServidor()) return
  const cuerpo: Record<string, unknown> = { criaderos_delta: Math.max(0, Math.min(20, Math.round(criaderos))), clean_rooms: 1 }
  if (ubigeo) cuerpo.ubigeo = ubigeo
  void api('/api/community/impact', { ...P, metodo: 'POST', cuerpo, keepalive: true }).catch(() => {})
}

/** Tipos de aviso: frontend ↔ backend */
export const TIPO_A_API: Record<TipoAviso, AvisoApi['type']> = {
  recojo: 'cleanup',
  fumigacion: 'fumigation',
  brigada: 'brigade',
  otro: 'other',
}
export const TIPO_DE_API: Record<AvisoApi['type'], TipoAviso> = {
  cleanup: 'recojo',
  fumigation: 'fumigacion',
  brigade: 'brigada',
  other: 'otro',
}

/* ---------- Ubigeo del distrito del hogar (se busca una vez y se recuerda) ---------- */
function plano(t: string) {
  return t
    .toUpperCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

export async function ubigeoDe(distrito: Distrito): Promise<string | null> {
  const clave = `rikuy:ubigeo:${plano(distrito.nombre)}|${plano(distrito.provincia)}`
  const guardado = leer<string | null>(clave, null)
  if (guardado) return guardado
  if (!conServidor()) return null
  try {
    const lista = await api<{ ubigeo: string; district: string; province: string }[]>(
      `/api/dengue/districts?query=${encodeURIComponent(distrito.nombre)}`,
      P,
    )
    const m =
      lista.find((d) => plano(d.district) === plano(distrito.nombre) && plano(d.province) === plano(distrito.provincia)) ??
      lista.find((d) => plano(d.district) === plano(distrito.nombre))
    if (m) guardar(clave, m.ubigeo)
    return m?.ubigeo ?? null
  } catch {
    return null
  }
}
