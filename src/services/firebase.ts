/**
 * Firebase Authentication (SDK web).
 *
 * Si las variables VITE_FIREBASE_* no están definidas, la app funciona en MODO DEMO:
 * las cuentas y el hogar se guardan solo en este navegador.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth'

const env = import.meta.env
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: env.VITE_FIREBASE_APP_ID?.trim(),
}

/** true cuando hay configuración de Firebase: la app usa cuentas reales y el backend. */
export const CONECTADO = Boolean(config.apiKey && config.projectId)

let app: FirebaseApp | null = null
let auth: Auth | null = null

function obtenerAuth(): Auth {
  if (!CONECTADO) throw new Error('Firebase no está configurado')
  if (!auth) {
    app = initializeApp(config)
    auth = getAuth(app)
    auth.languageCode = 'es'
    const emulador = env.VITE_FIREBASE_AUTH_EMULATOR_HOST?.trim()
    if (emulador) connectAuthEmulator(auth, `http://${emulador}`, { disableWarnings: true })
  }
  return auth
}

/** Error con un mensaje listo para mostrar. */
export class ErrorAmigable extends Error {
  constructor(mensaje: string) {
    super(mensaje)
    this.name = 'ErrorAmigable'
  }
}

/** Traduce los códigos de Firebase Authentication a mensajes claros. */
function traducir(e: unknown): ErrorAmigable {
  const code = (e as { code?: string })?.code ?? ''
  const mensajes: Record<string, string> = {
    'auth/invalid-credential': 'El correo o la contraseña no son correctos.',
    'auth/invalid-login-credentials': 'El correo o la contraseña no son correctos.',
    'auth/wrong-password': 'El correo o la contraseña no son correctos.',
    'auth/user-not-found': 'El correo o la contraseña no son correctos.',
    'auth/invalid-email': 'Escribe un correo electrónico válido.',
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión.',
    'auth/weak-password': 'La contraseña es muy débil. Usa al menos 8 caracteres.',
    'auth/user-disabled': 'Esta cuenta está deshabilitada.',
    'auth/too-many-requests': 'Hubo demasiados intentos. Espera unos minutos e inténtalo otra vez.',
    'auth/network-request-failed': 'No hay conexión. Revisa tu internet e inténtalo otra vez.',
    'auth/missing-email': 'Escribe tu correo electrónico.',
    'auth/operation-not-allowed': 'El registro con correo no está activado en Firebase (Authentication > Método de acceso).',
    'auth/configuration-not-found': 'Firebase Authentication no está configurado en este proyecto.',
  }
  if (!mensajes[code]) console.error('[Firebase Auth]', code || e)
  return new ErrorAmigable(mensajes[code] ?? 'No pudimos completar la operación. Inténtalo otra vez.')
}

/** Espera a que Firebase sepa si hay una sesión guardada. */
export function esperarUsuario(): Promise<User | null> {
  const a = obtenerAuth()
  return new Promise((resolve) => {
    const dejar = onAuthStateChanged(a, (u) => {
      dejar()
      resolve(u)
    })
  })
}

export function usuarioActual(): User | null {
  return CONECTADO ? obtenerAuth().currentUser : null
}

export async function iniciarSesion(email: string, password: string, recordar: boolean): Promise<User> {
  const a = obtenerAuth()
  try {
    await setPersistence(a, recordar ? browserLocalPersistence : browserSessionPersistence)
    const cred = await signInWithEmailAndPassword(a, email, password)
    return cred.user
  } catch (e) {
    throw traducir(e)
  }
}

export async function crearCuenta(nombre: string, email: string, password: string): Promise<User> {
  const a = obtenerAuth()
  try {
    await setPersistence(a, browserLocalPersistence)
    const cred = await createUserWithEmailAndPassword(a, email, password)
    await updateProfile(cred.user, { displayName: nombre }).catch(() => {})
    return cred.user
  } catch (e) {
    throw traducir(e)
  }
}

export async function enviarRecuperacion(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(obtenerAuth(), email)
  } catch (e) {
    // Por seguridad no revelamos si el correo existe
    if ((e as { code?: string })?.code === 'auth/user-not-found') return
    throw traducir(e)
  }
}

export async function salirDeFirebase(): Promise<void> {
  if (!CONECTADO) return
  await signOut(obtenerAuth()).catch(() => {})
}

/** ID Token para el backend. `renovar` fuerza uno nuevo (tras token_expired). */
export async function obtenerToken(renovar = false): Promise<string | null> {
  const u = usuarioActual()
  return u ? u.getIdToken(renovar) : null
}
