import { useState } from 'react'
import Login from './pages/Login'
import Register from './pages/Register'
import HomeSetup from './pages/HomeSetup'
import Dashboard from './pages/Dashboard'
import FeverHelp from './pages/FeverHelp'
import Inspection from './pages/inspeccion/Inspection'
import type { AmbienteId, Hogar, Progreso } from './types'

type Screen = 'login' | 'register' | 'setup' | 'home' | 'fever' | 'inspection' | 'flood'

const HOGAR_KEY = 'rikuy:hogar'
const PROGRESO_KEY = 'rikuy:progreso'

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
  const [screen, setScreen] = useState<Screen>('login')
  const [nombre, setNombre] = useState('')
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
          setNombre(name)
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
        onExit={hogar ? () => setScreen('home') : undefined}
        onComplete={(h) => {
          // TODO: guardar en Firestore, por ejemplo:
          // await setDoc(doc(db, 'hogares', user.uid), h)
          guardar(HOGAR_KEY, h)
          setHogar(h)
          setScreen('home')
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
        onEditHome={() => setScreen('setup')}
        onLogout={() => setScreen('login')}
      />
    )
  }

  return (
    <Login
      onLogin={async ({ email }) => {
        // TODO: Firebase
        // const cred = await signInWithEmailAndPassword(auth, email, password)
        // setNombre(cred.user.displayName ?? '')
        await new Promise((r) => setTimeout(r, 700))
        setNombre(email.split('@')[0])
        // Si el hogar ya está configurado, va al inicio; si no, a configurarlo.
        setScreen(hogar ? 'home' : 'setup')
      }}
      onCreateAccount={() => setScreen('register')}
      onForgotPassword={() => console.log('Recuperar contraseña')}
    />
  )
}
