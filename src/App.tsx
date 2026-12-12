import { useEffect, useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'
import HomeSetup from './pages/HomeSetup'
import Dashboard from './pages/Dashboard'
import FeverHelp from './pages/FeverHelp'
import Alerts from './pages/Alerts'
import CommunityPanel from './pages/panel/CommunityPanel'
import Profile, { type Usuario } from './pages/Profile'
import Inspection from './pages/inspeccion/Inspection'
import type { AmbienteId, Hogar, Progreso } from './types'

type Screen = 'login' | 'register' | 'setup' | 'home' | 'fever' | 'inspection' | 'flood' | 'alerts' | 'panel' | 'profile'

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

function guardar(key: string, valor: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(valor))
  } catch {
    /* sin almacenamiento disponible: seguimos solo en memoria */
  }
}

export default function App() {
  // Con #panel en la URL se abre directo el panel para promotores (útil en la demo)
  const [screen, setScreen] = useState<Screen>(() =>
    typeof window !== 'undefined' && window.location.hash === '#panel' ? 'panel' : 'login',
  )
  const [usuario, setUsuarioState] = useState<Usuario>(() => leer<Usuario>(USUARIO_KEY) ?? { nombre: '', email: '' })
  const nombre = usuario.nombre
  function setUsuario(u: Usuario) {
    guardar(USUARIO_KEY, u)
    setUsuarioState(u)
  }
  /** A dónde volver después de editar el hogar */
  const [volverA, setVolverA] = useState<'home' | 'profile'>('home')
  // También si se escribe #panel en la dirección con la app ya abierta
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#panel') setScreen('panel')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const [hogar, setHogar] = useState<Hogar | null>(() => leer<Hogar>(HOGAR_KEY))
  const [progreso, setProgreso] = useState<Progreso>(() => leer<Progreso>(PROGRESO_KEY) ?? PROGRESO_VACIO)
  const [ambienteInicial, setAmbienteInicial] = useState<AmbienteId | undefined>()

  if (screen === 'register') {
    return (
      <Register
        onRegister={async ({ name, email }) => {
          // TODO: Firebase
          // const cred = await createUserWithEmailAndPassword(auth, email, password)
          // await updateProfile(cred.user, { displayName: name })
          await new Promise((r) => setTimeout(r, 700))
          console.log('Cuenta creada:', email)
          setUsuario({ nombre: name, email })
          setVolverA('home')
          setScreen('setup')
        }}
        onGoToLogin={() => setScreen('login')}
      />
    )
  }

  if (screen === 'setup') {
    return (
      <HomeSetup
        nombre={nombre}
        inicial={hogar}
        onExit={hogar ? () => setScreen(volverA) : undefined}
        textoFinal={volverA === 'profile' ? 'Volver a mi perfil' : 'Ir al inicio'}
        onComplete={(h) => {
          // TODO: guardar en Firestore, por ejemplo:
          // await setDoc(doc(db, 'hogares', user.uid), h)
          guardar(HOGAR_KEY, h)
          setHogar(h)
          setScreen(volverA)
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
        onExit={() => setScreen('home')}
      />
    )
  }

  if (screen === 'panel') {
    return (
      <CommunityPanel
        onExit={() => {
          if (window.location.hash === '#panel') history.replaceState(null, '', window.location.pathname)
          setScreen('login')
        }}
      />
    )
  }

  if (screen === 'alerts' && hogar) {
    return (
      <Alerts
        distrito={hogar.distrito}
        onBack={() => setScreen('home')}
        onInspect={() => {
          setAmbienteInicial(undefined)
          setScreen('inspection')
        }}
        onFever={() => setScreen('fever')}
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
        onExit={() => setScreen('home')}
      />
    )
  }

  if (screen === 'fever' && hogar) {
    return <FeverHelp distrito={hogar.distrito} onBack={() => setScreen('home')} />
  }

  if (screen === 'profile' && hogar) {
    return (
      <Profile
        usuario={usuario}
        hogar={hogar}
        progreso={progreso}
        onBack={() => setScreen('home')}
        onEditHome={() => {
          setVolverA('profile')
          setScreen('setup')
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
          setHogar(null)
          setProgreso(PROGRESO_VACIO)
          setUsuarioState({ nombre: '', email: '' })
          setScreen('login')
        }}
        onLogout={() => setScreen('login')}
      />
    )
  }

  if (screen === 'home' && hogar) {
    return (
      <Dashboard
        nombre={nombre}
        hogar={hogar}
        progreso={progreso}
        onStartInspection={(ambiente) => {
          setAmbienteInicial(ambiente)
          setScreen('inspection')
        }}
        onFlooded={() => setScreen('flood')}
        onFever={() => setScreen('fever')}
        onAlerts={() => setScreen('alerts')}
        onEditHome={() => {
          setVolverA('home')
          setScreen('setup')
        }}
        onProfile={() => setScreen('profile')}
        onLogout={() => setScreen('login')}
      />
    )
  }

  return (
    <Login
      onLogin={async ({ email }) => {
        // TODO: Firebase
        // const cred = await signInWithEmailAndPassword(auth, email, password)
        // setUsuario({ nombre: cred.user.displayName ?? '', email })
        await new Promise((r) => setTimeout(r, 700))
        // Mientras no haya backend: si ya se registró en este navegador, usamos su nombre
        const mismo = usuario.email.toLowerCase() === email.toLowerCase()
        setUsuario({ nombre: mismo && usuario.nombre ? usuario.nombre : email.split('@')[0], email })
        setVolverA('home')
        // Si el hogar ya está configurado, va al inicio; si no, a configurarlo.
        setScreen(hogar ? 'home' : 'setup')
      }}
      onCreateAccount={() => setScreen('register')}
      onForgotPassword={() => console.log('Recuperar contraseña')}
      onOpenPanel={() => setScreen('panel')}
    />
  )
}
