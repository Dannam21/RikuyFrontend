/**
 * Sesión del usuario en este navegador (mientras no haya Firebase Authentication).
 *
 * - Con "Recordarme": se guarda en localStorage → sigue iniciada aunque cierre el navegador.
 * - Sin "Recordarme": se guarda en sessionStorage → sobrevive a recargar la página
 *   (por ejemplo, cuando Android recarga al volver de la cámara), pero se borra al cerrar la pestaña.
 *
 * Con Firebase, esto se reemplaza por setPersistence(auth, browserLocalPersistence | browserSessionPersistence)
 * y onAuthStateChanged.
 */
export type Sesion = { email: string; recordar: boolean; desde: string }

const KEY = 'rikuy:sesion'

export function guardarSesion(email: string, recordar: boolean) {
  const s: Sesion = { email, recordar, desde: new Date().toISOString() }
  try {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
    ;(recordar ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(s))
  } catch {
    /* sin almacenamiento: la sesión dura solo mientras la app esté abierta */
  }
}

export function leerSesion(): Sesion | null {
  try {
    const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Sesion) : null
  } catch {
    return null
  }
}

export function cerrarSesion() {
  try {
    localStorage.removeItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch {
    /* sin almacenamiento */
  }
}
