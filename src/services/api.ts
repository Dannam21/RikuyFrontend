/**
 * Cliente HTTP del backend de Rikuy (FastAPI v0.3.0). Contrato: docs/API_CONTRACT.md del backend.
 *
 *  - VITE_API_URL definida → se llama a esa URL (app publicada).
 *  - En desarrollo sin VITE_API_URL → mismo origen; Vite reenvía /api, /health y /ready al backend.
 *  - Las rutas privadas envían "Authorization: Bearer <ID token de Firebase>".
 *    Si el backend responde token_expired, se renueva el token una sola vez.
 */
import { obtenerToken } from './firebase'

const urlConfigurada = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '')
export const API_BASE: string | null = urlConfigurada || (import.meta.env.DEV ? '' : null)

/** Evento que avisa a la app que la sesión ya no es válida (token revocado o inválido). */
export const EVENTO_SESION_INVALIDA = 'rikuy:sesion-invalida'

const MENSAJES: Record<string, string> = {
  authentication_required: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  invalid_token: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  token_expired: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  token_revoked: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  user_disabled: 'Esta cuenta está deshabilitada.',
  consent_required: 'Necesitamos tu autorización para continuar.',
  consent_changed: 'Tu autorización cambió. Vuelve a autorizar para continuar.',
  notice_version_mismatch: 'El aviso de privacidad se actualizó. Revísalo otra vez.',
  profile_not_found: 'No encontramos tu perfil.',
  home_not_found: 'No encontramos tu casa en el servidor.',
  room_not_found: 'No encontramos ese ambiente en el servidor.',
  inspection_not_found: 'No encontramos esa inspección.',
  invalid_inspection_transition: 'La inspección ya no se puede cambiar.',
  firestore_unavailable: 'El servidor no está disponible en este momento.',
  auth_unavailable: 'El servidor no está disponible en este momento.',
  invalid_request: 'Algunos datos no son válidos.',
  media_processing_disabled: 'El análisis con IA no está disponible por ahora.',
  analysis_failed: 'La IA no pudo analizar esta foto. Intenta con otra, con mejor luz.',
  image_too_large: 'La foto es muy pesada. Intenta con otra.',
  unsupported_media: 'No pudimos leer esa imagen. Intenta con otra foto.',
  live_unavailable: 'El escaneo en vivo no está disponible por ahora. Usa «Tomar foto» o «Subir fotos o videos».',
}

export class ApiError extends Error {
  readonly codigo: string
  readonly status: number

  constructor(codigo: string, status: number, mensaje?: string) {
    super(mensaje ?? MENSAJES[codigo] ?? 'No pudimos completar la operación. Inténtalo otra vez.')
    this.name = 'ApiError'
    this.codigo = codigo
    this.status = status
  }
}

type Opciones = {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  cuerpo?: unknown
  /** Ruta privada: envía el ID token */
  privada?: boolean
  ms?: number
  signal?: AbortSignal
  /** Para cancelar inspecciones al cerrar la pestaña */
  keepalive?: boolean
}

async function pedir(ruta: string, o: Opciones, renovar: boolean): Promise<Response> {
  if (API_BASE === null) throw new ApiError('sin_servidor', 0, 'No hay un servidor configurado.')
  const headers = new Headers()
  if (o.privada) {
    const token = await obtenerToken(renovar)
    if (!token) throw new ApiError('authentication_required', 401)
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (o.cuerpo !== undefined) headers.set('Content-Type', 'application/json')

  const ctrl = new AbortController()
  const corte = window.setTimeout(() => ctrl.abort(), o.ms ?? 12000)
  const alAbortar = () => ctrl.abort()
  o.signal?.addEventListener('abort', alAbortar, { once: true })
  try {
    return await fetch(`${API_BASE}${ruta}`, {
      method: o.metodo ?? 'GET',
      headers,
      body: o.cuerpo !== undefined ? JSON.stringify(o.cuerpo) : undefined,
      signal: ctrl.signal,
      keepalive: o.keepalive,
    })
  } catch {
    if (o.signal?.aborted) throw new ApiError('cancelado', 0, 'Operación cancelada.')
    if (ctrl.signal.aborted) throw new ApiError('tiempo', 0, 'El servidor tardó demasiado en responder.')
    throw new ApiError('red', 0, 'No pudimos conectarnos con el servidor.')
  } finally {
    window.clearTimeout(corte)
    o.signal?.removeEventListener('abort', alAbortar)
  }
}

async function codigoDe(res: Response): Promise<string> {
  try {
    const d = (await res.json()) as { detail?: { code?: string } | unknown }
    const code = (d.detail as { code?: string } | undefined)?.code
    return typeof code === 'string' ? code : `http_${res.status}`
  } catch {
    return `http_${res.status}`
  }
}

/** Llama al backend y devuelve el JSON (o undefined con 204). */
export async function api<T = unknown>(ruta: string, o: Opciones = {}): Promise<T> {
  let res = await pedir(ruta, o, false)
  let codigo = res.ok ? '' : await codigoDe(res)

  // Token vencido: una sola renovación
  if (!res.ok && codigo === 'token_expired' && o.privada) {
    res = await pedir(ruta, o, true)
    codigo = res.ok ? '' : await codigoDe(res)
  }

  if (!res.ok) {
    if (['token_revoked', 'invalid_token', 'token_expired', 'user_disabled'].includes(codigo)) {
      window.dispatchEvent(new CustomEvent(EVENTO_SESION_INVALIDA, { detail: codigo }))
    }
    throw new ApiError(codigo, res.status)
  }
  if (res.status === 204) return undefined as T
  try {
    return (await res.json()) as T
  } catch {
    throw new ApiError('formato', res.status, 'El servidor respondió algo que no esperábamos.')
  }
}
