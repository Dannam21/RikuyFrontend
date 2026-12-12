/**
 * Operaciones del backend de Rikuy v0.3.0 (rutas privadas con Firebase ID token).
 * Contrato completo: docs/API_CONTRACT.md del backend.
 */
import { api } from './api'

export type PerfilApi = { uid: string; display_name: string; role: string; status: string }
export type HogarApi = {
  id: string
  name: string
  housing_type: 'house' | 'apartment' | 'other'
  household_size: number | null
  district_code: string | null
  status: 'active' | 'archived'
}
export type TipoAmbienteApi =
  | 'kitchen'
  | 'bathroom'
  | 'bedroom'
  | 'living_room'
  | 'patio'
  | 'garden'
  | 'laundry'
  | 'rooftop'
  | 'water_storage'
  | 'other'
export type AmbienteApi = { id: string; home_id: string; name: string; room_type: TipoAmbienteApi; status: string }
export type Pagina<T> = { items: T[]; next_cursor: string | null }
export type Finalidad = 'location_processing' | 'image_analysis' | 'video_analysis' | 'live_camera_analysis'
export type ConsentimientoApi = {
  purpose: Finalidad
  granted: boolean
  notice_version: string
  granted_at: string | null
  revoked_at: string | null
}
export type ListaConsentimientos = { current_notice_version: string; items: ConsentimientoApi[] }
export type InspeccionApi = {
  id: string
  home_id: string
  room_id: string | null
  mode: 'images' | 'video' | 'live'
  status: 'created' | 'in_progress' | 'completed' | 'cancelled' | 'failed'
  findings_count: number
}
export type Salud = { status: 'ok'; service: 'rikuy-backend'; version: string }

const P = { privada: true } as const

// ---------- Servicio ----------
export const salud = (signal?: AbortSignal) => api<Salud>('/health', { ms: 6000, signal })

// ---------- Perfil ----------
export const miPerfil = () => api<PerfilApi>('/api/users/me', P)
export const crearPerfil = (display_name: string) =>
  api<PerfilApi>('/api/users/me/profile', { ...P, metodo: 'POST', cuerpo: { display_name } })
export const actualizarPerfil = (display_name: string) =>
  api<PerfilApi>('/api/users/me/profile', { ...P, metodo: 'PATCH', cuerpo: { display_name } })

// ---------- Viviendas ----------
export const listarHogares = () => api<Pagina<HogarApi>>('/api/homes?limit=50', P)
export const crearHogar = (cuerpo: { name: string; housing_type: HogarApi['housing_type']; household_size?: number | null }) =>
  api<HogarApi>('/api/homes', { ...P, metodo: 'POST', cuerpo })
export const actualizarHogar = (id: string, cuerpo: Partial<Pick<HogarApi, 'name' | 'housing_type' | 'household_size'>>) =>
  api<HogarApi>(`/api/homes/${id}`, { ...P, metodo: 'PATCH', cuerpo })
export const archivarHogar = (id: string) => api<void>(`/api/homes/${id}`, { ...P, metodo: 'DELETE' })

// ---------- Ambientes ----------
export async function listarAmbientes(homeId: string): Promise<AmbienteApi[]> {
  const todos: AmbienteApi[] = []
  let cursor: string | null = null
  for (let i = 0; i < 10; i++) {
    const q: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
    const pag: Pagina<AmbienteApi> = await api<Pagina<AmbienteApi>>(`/api/homes/${homeId}/rooms?limit=50${q}`, P)
    todos.push(...pag.items)
    if (!pag.next_cursor) break
    cursor = pag.next_cursor
  }
  return todos
}
export const crearAmbiente = (homeId: string, name: string, room_type: TipoAmbienteApi) =>
  api<AmbienteApi>(`/api/homes/${homeId}/rooms`, { ...P, metodo: 'POST', cuerpo: { name, room_type } })
export const archivarAmbiente = (homeId: string, roomId: string) =>
  api<void>(`/api/homes/${homeId}/rooms/${roomId}`, { ...P, metodo: 'DELETE' })

// ---------- Consentimientos ----------
export const listarConsentimientos = () => api<ListaConsentimientos>('/api/users/me/consents', P)
export const decidirConsentimiento = (purpose: Finalidad, granted: boolean, notice_version?: string) =>
  api<ConsentimientoApi>(`/api/users/me/consents/${purpose}`, {
    ...P,
    metodo: 'PUT',
    cuerpo: granted ? { granted, notice_version } : { granted },
  })

// ---------- Inspecciones ----------
export type ModoInspeccionApi = InspeccionApi['mode']
/** Finalidad de consentimiento que exige cada modalidad (contrato del backend) */
export const FINALIDAD_POR_MODO: Record<ModoInspeccionApi, Finalidad> = {
  images: 'image_analysis',
  video: 'video_analysis',
  live: 'live_camera_analysis',
}
export const crearInspeccion = (home_id: string, room_id: string | null, mode: ModoInspeccionApi = 'images') =>
  api<InspeccionApi>('/api/inspections', {
    ...P,
    metodo: 'POST',
    cuerpo: room_id ? { home_id, room_id, mode } : { home_id, mode },
  })
export const iniciarInspeccion = (id: string) =>
  api<InspeccionApi>(`/api/inspections/${id}/start`, { ...P, metodo: 'POST', cuerpo: {} })
export const cancelarInspeccion = (id: string, keepalive = false) =>
  api<InspeccionApi>(`/api/inspections/${id}/cancel`, { ...P, metodo: 'POST', cuerpo: {}, keepalive })
export type ResultadoInspeccionApi = 'clean' | 'pending_actions'
export const completarInspeccion = (id: string, result?: ResultadoInspeccionApi) =>
  api<InspeccionApi>(`/api/inspections/${id}/complete`, { ...P, metodo: 'POST', cuerpo: result ? { result } : {} })

// ---------- Análisis de fotos con Gemini (el backend guarda solo el reporte, nunca la imagen) ----------
export type HallazgoApi = {
  id: string
  object: string
  status: 'with_water' | 'uncovered' | 'uncertain'
  explanation: string
  box?: number[] | null
}
export type AnalisisApi = { findings: HallazgoApi[]; summary: string; model: string; ai_generated: boolean }
export type VerificacionApi = AnalisisApi & { result: 'corrected' | 'not_corrected' | 'needs_review' }
/** El modelo puede tardar (hasta 90 s por intento y 1 reintento en el backend): se espera hasta 200 s */
const MS_ANALISIS = 200000
export const analizarEnServidor = (id: string, image_base64: string, context: 'inspection' | 'flood') =>
  api<AnalisisApi>(`/api/inspections/${id}/analyze`, {
    ...P,
    metodo: 'POST',
    cuerpo: { image_base64, mime_type: 'image/jpeg', context },
    ms: MS_ANALISIS,
  })
export const verificarEnServidor = (id: string, before_image_base64: string, after_image_base64: string) =>
  api<VerificacionApi>(`/api/inspections/${id}/verify`, {
    ...P,
    metodo: 'POST',
    cuerpo: { before_image_base64, after_image_base64, mime_type: 'image/jpeg' },
    ms: MS_ANALISIS,
  })

// ---------- Escaneo en vivo (todavía no existe en el backend v0.3.0; ver docs/CONTRATO_LIVE.md) ----------
export type SesionLiveApi = { token: string; model: string; expires_at: string }
export const pedirSesionLive = (inspection_id: string) =>
  api<SesionLiveApi>('/api/live/session', { ...P, metodo: 'POST', cuerpo: { inspection_id } })
