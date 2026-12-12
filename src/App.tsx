import { useEffect, useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import HomeSetup from './pages/HomeSetup'
import Dashboard from './pages/Dashboard'
import FeverHelp from './pages/FeverHelp'
import Alerts from './pages/Alerts'
import CommunityPanel from './pages/panel/CommunityPanel'
import Profile, { type Usuario } from './pages/Profile'
import Impact from './pages/Impact'
import { borrarImpacto } from './utils/impacto'
import Inspection from './pages/inspeccion/Inspection'
import { useNavegacion } from './utils/navegacion'
import { cerrarSesion, guardarSesion, leerSesion } from './utils/sesion'
import type { AmbienteId, Hogar, Progreso } from './types'

type Screen =
  | 'login'
  | 'register'
  | 'forgot'
  | 'setup'
  | 'home'
  | 'fever'
  | 'inspection'
  | 'flood'
  | 'alerts'
  | 'panel'
  | 'profile'
  | 'impacto'

/** Pantallas que se pueden ver sin iniciar sesión */
const PUBLICAS: Screen[] = ['login', 'register', 'forgot', 'panel']

const HOGAR_KEY = 'rikuy:hogar'
const PROGRESO_KEY = 'rikuy:progreso'
const USUARIO_KEY = 'rikuy:usuario'
const VISITAS_KEY = 'rikuy:visitas'

const PROGRESO_VACIO: Progreso = { estados: {}, pendientes: {}, ultimaRevision: null, racha: 0 }

function leer<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

/** "danna.mendez@correo.com" → "Danna" (cuando no conocemos el nombre real) */
function nombreDesdeCorreo(email: string) {
  const primero = email.split('@')[0].split(/[._\-+\d]+/).find(Boolean) ?? ''
  return primero.charAt(0).toUpperCase() + primero.slice(1).toLowerCase()
}

function guardar(key: string, valor: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(valor))
  } catch {
    /* sin almacenamiento disponible: seguimos solo en memoria */
  }
}

export default function App() {
  const [usuario, setUsuarioState] = useState<Usuario>(() => leer<Usuario>(USUARIO_KEY) ?? { nombre: '', email: '' })
  const [hogar, setHogar] = useState<Hogar | null>(() => leer<Hogar>(HOGAR_KEY))
  const [progreso, setProgreso] = useState<Progreso>(() => leer<Progreso>(PROGRESO_KEY) ?? PROGRESO_VACIO)
  const [conSesion, setConSesion] = useState(() => leerSesion() !== null)
  const [ambienteInicial, setAmbienteInicial] = useState<AmbienteId | undefined>()
  /** A dónde volver después de editar el hogar */
  const [volverTras, setVolverTras] = useState<'home' | 'profile'>('home')
  /** Correo escrito en el login, para la pantalla de recuperar contraseña */
  const [emailOlvido, setEmailOlvido] = useState('')

  const nombre = usuario.nombre
  function setUsuario(u: Usuario) {
    guardar(USUARIO_KEY, u)
    setUsuarioState(u)
  }

  // Corrige pantallas no permitidas: sin sesión → login; sin hogar → configurarlo
  function permitida(s: Screen): Screen {
    // Con la sesión iniciada no tiene sentido volver al login o al registro
    if ((s === 'login' || s === 'register' || s === 'forgot') && leerSesion()) {
      return leer<Hogar>(HOGAR_KEY) ? 'home' : 'setup'
    }
    if (PUBLICAS.includes(s)) return s
    if (!leerSesion()) return 'login'
    if (s !== 'setup' && !leer<Hogar>(HOGAR_KEY)) return 'setup'
    return s
  }

  const { screen, ir, atras, volverA } = useNavegacion<Screen>(() => {
    // Con #panel en la URL se abre directo el panel para promotores (útil en la demo)
    if (window.location.hash === '#panel') return 'panel'
    // Si hay una sesión guardada, entra directo
    if (leerSesion()) return leer<Hogar>(HOGAR_KEY) ? 'home' : 'setup'
    return 'login'
  }, permitida)

  // También si se escribe #panel en la dirección con la app ya abierta
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#panel') ir('panel')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [ir])

  function salir() {
    cerrarSesion()
    setConSesion(false)
    ir('login', { reemplazar: true })
  }

  if (screen === 'register') {
    return (
      <Register
        onRegister={async ({ name, email }) => {
          // TODO: Firebase
          // const cred = await createUserWithEmailAndPassword(auth, email, password)
          // await updateProfile(cred.user, { displayName: name })
          await new Promise((r) => setTimeout(r, 700))
          setUsuario({ nombre: name, email })
          guardarSesion(email, true)
          setConSesion(true)
          setVolverTras('home')
          // reemplazar: con "atrás" no se vuelve al formulario de una cuenta ya creada
          ir('setup', { reemplazar: true })
        }}
        onGoToLogin={() => atras('login')}
      />
    )
  }

  if (screen === 'forgot') {
    return (
      <ForgotPassword
        emailInicial={emailOlvido}
        onSend={async (email) => {
          // TODO: Firebase → await sendPasswordResetEmail(auth, email)
          await new Promise((r) => setTimeout(r, 900))
          console.log('Enlace de recuperación solicitado para', email)
        }}
        onBack={() => atras('login')}
      />
    )
  }

  if (screen === 'setup' && conSesion) {
    return (
      <HomeSetup
        nombre={nombre}
        inicial={hogar}
        onExit={hogar ? () => atras(volverTras) : undefined}
        textoFinal={volverTras === 'profile' ? 'Volver a mi perfil' : 'Ir al inicio'}
        onComplete={(h) => {
          // TODO: guardar en Firestore, por ejemplo:
          // await setDoc(doc(db, 'hogares', user.uid), h)
          guardar(HOGAR_KEY, h)
          setHogar(h)
          if (volverTras === 'profile') atras('profile')
          else ir('home', { reemplazar: true })
        }}
      />
    )
  }

  if (screen === 'inspection' && hogar) {
    return (
      <Inspection
        hogar={hogar}
        progreso={progreso}
        ambienteInicial={ambienteInicial}
        onProgreso={(p) => {
          // TODO: guardar también en Firestore cuando el backend esté listo
          guardar(PROGRESO_KEY, p)
          setProgreso(p)
        }}
        onExit={() => volverA('home')}
      />
    )
  }

  if (screen === 'panel') {
    return (
      <CommunityPanel
        onExit={() => ir(conSesion && hogar ? 'home' : 'login', { reemplazar: true, url: window.location.pathname })}
      />
    )
  }

  if (screen === 'alerts' && hogar) {
    return (
      <Alerts
        distrito={hogar.distrito}
        onBack={() => atras('home')}
        onInspect={() => {
          setAmbienteInicial(undefined)
          ir('inspection')
        }}
        onFever={() => ir('fever')}
      />
    )
  }

  if (screen === 'flood' && hogar) {
    return (
      <Inspection
        modo="inundacion"
        hogar={hogar}
        progreso={progreso}
        onProgreso={() => {
          /* el modo inundación no cambia el estado de los ambientes */
        }}
        onExit={() => volverA('home')}
      />
    )
  }

  if (screen === 'fever' && hogar) {
    return <FeverHelp distrito={hogar.distrito} onBack={() => atras('home')} />
  }

  if (screen === 'profile' && hogar) {
    return (
      <Profile
        usuario={usuario}
        hogar={hogar}
        progreso={progreso}
        onBack={() => atras('home')}
        onEditHome={() => {
          setVolverTras('profile')
          ir('setup')
        }}
        onResetProgress={() => {
          // TODO: reiniciar también en el backend
          guardar(PROGRESO_KEY, PROGRESO_VACIO)
          setProgreso(PROGRESO_VACIO)
        }}
        onDeleteData={() => {
          for (const k of [HOGAR_KEY, PROGRESO_KEY, USUARIO_KEY, VISITAS_KEY]) {
            try {
              localStorage.removeItem(k)
            } catch {
              /* sin almacenamiento */
            }
          }
          borrarImpacto()
          setHogar(null)
          setProgreso(PROGRESO_VACIO)
          setUsuarioState({ nombre: '', email: '' })
          salir()
        }}
        onLogout={salir}
      />
    )
  }

  if (screen === 'impacto' && hogar) {
    return (
      <Impact
        hogar={hogar}
        progreso={progreso}
        onBack={() => atras('home')}
        onInspect={() => {
          setAmbienteInicial(undefined)
          ir('inspection')
        }}
      />
    )
  }

  if (screen === 'home' && hogar && conSesion) {
    return (
      <Dashboard
        nombre={nombre}
        hogar={hogar}
        progreso={progreso}
        onStartInspection={(ambiente) => {
          setAmbienteInicial(ambiente)
          ir('inspection')
        }}
        onFlooded={() => ir('flood')}
        onFever={() => ir('fever')}
        onAlerts={() => ir('alerts')}
        onEditHome={() => {
          setVolverTras('home')
          ir('setup')
        }}
        onProfile={() => ir('profile')}
        onImpact={() => ir('impacto')}
        onLogout={salir}
      />
    )
  }

  return (
    <Login
      emailInicial={usuario.email}
      onLogin={async ({ email, remember }) => {
        // TODO: Firebase
        // await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence)
        // const cred = await signInWithEmailAndPassword(auth, email, password)
        // setUsuario({ nombre: cred.user.displayName ?? '', email })
        await new Promise((r) => setTimeout(r, 700))
        // Mientras no haya backend: si ya se registró en este navegador, usamos su nombre
        const mismo = usuario.email.toLowerCase() === email.toLowerCase()
        setUsuario({ nombre: mismo && usuario.nombre ? usuario.nombre : nombreDesdeCorreo(email), email })
        guardarSesion(email, remember)
        setConSesion(true)
        setVolverTras('home')
        // reemplazar: con "atrás" desde el inicio no se vuelve al login
        ir(hogar ? 'home' : 'setup', { reemplazar: true })
      }}
      onCreateAccount={() => ir('register')}
      onForgotPassword={(email) => {
        setEmailOlvido(email)
        ir('forgot')
      }}
      onOpenPanel={() => ir('panel')}
    />
  )
}
