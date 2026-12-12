import { useCallback, useEffect, useState } from 'react'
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
import LiveScan from './pages/LiveScan'
import Voice from './pages/Voice'
import Community from './pages/comunidad/Community'
import { borrarImpacto } from './utils/impacto'
import Inspection from './pages/inspeccion/Inspection'
import { useNavegacion } from './utils/navegacion'
import { cerrarSesion, guardarSesion, leerSesion } from './utils/sesion'
import { EVENTO_SESION_INVALIDA } from './services/api'
import {
  CONECTADO,
  crearCuenta,
  enviarRecuperacion,
  esperarUsuario,
  iniciarSesion,
  salirDeFirebase,
  usuarioActual,
} from './services/firebase'
import { archivarHogarRemoto, borrarRemoto, entrarAlServidor, leerRemoto, sincronizarHogar } from './utils/servidor'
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
  | 'live'
  | 'voz'
  | 'comunidad'

/** Pantallas que se pueden ver sin iniciar sesión */
const PUBLICAS: Screen[] = ['login', 'register', 'forgot', 'panel']

const HOGAR_KEY = 'rikuy:hogar'
const PROGRESO_KEY = 'rikuy:progreso'
const USUARIO_KEY = 'rikuy:usuario'
const VISITAS_KEY = 'rikuy:visitas'
/** Datos de la casa que pertenecen a una cuenta (se borran si entra otra cuenta en este dispositivo) */
const CLAVES_DEL_HOGAR = [HOGAR_KEY, PROGRESO_KEY, VISITAS_KEY, 'rikuy:mision']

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
  /** Casa guardada en el servidor sin distrito en este dispositivo: se usa para rellenar la configuración */
  const [hogarServidor, setHogarServidor] = useState<{ ambientes: AmbienteId[]; personas: number | null } | null>(null)
  /** Correo escrito en el login, para la pantalla de recuperar contraseña */
  const [emailOlvido, setEmailOlvido] = useState('')

  /** Con Firebase: se espera a saber si hay una sesión guardada antes de mostrar nada */
  const [authLista, setAuthLista] = useState(!CONECTADO)
  /** Aviso para mostrar en el login (por ejemplo, sesión vencida) */
  const [avisoLogin, setAvisoLogin] = useState<string | null>(null)
  /** Cambios del hogar que no llegaron al servidor */
  const [avisoSync, setAvisoSync] = useState<string | null>(null)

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

  const salir = useCallback(() => {
    void salirDeFirebase()
    cerrarSesion()
    setConSesion(false)
    ir('login', { reemplazar: true })
  }, [ir])

  // Firebase: ¿sigue la sesión guardada? Si no, vuelve al login
  useEffect(() => {
    if (!CONECTADO) return
    let vigente = true
    void esperarUsuario().then((u) => {
      if (!vigente) return
      if (!u && leerSesion()) {
        cerrarSesion()
        setConSesion(false)
        ir('login', { reemplazar: true })
      }
      setAuthLista(true)
    })
    return () => {
      vigente = false
    }
  }, [ir])

  // El backend avisó que el token ya no vale: cerrar sesión
  useEffect(() => {
    const alInvalidar = () => {
      setAvisoLogin('Tu sesión terminó. Vuelve a iniciar sesión.')
      salir()
    }
    window.addEventListener(EVENTO_SESION_INVALIDA, alInvalidar)
    return () => window.removeEventListener(EVENTO_SESION_INVALIDA, alInvalidar)
  }, [salir])

  /** Sube el hogar al servidor; si falla, queda pendiente y se reintenta después */
  const subirHogar = useCallback(async (h: Hogar) => {
    const u = usuarioActual()
    if (!CONECTADO || !u) return
    try {
      await sincronizarHogar(u.uid, h)
      setAvisoSync(null)
    } catch (e) {
      setAvisoSync(
        `No pudimos guardar tu casa en el servidor (${e instanceof Error ? e.message : 'error'}). Lo intentaremos otra vez.`,
      )
    }
  }, [])

  // Reintenta subir cambios pendientes al abrir la app y al recuperar internet.
  // También sube la casa que solo existe en el dispositivo (p. ej. creada cuando el servidor no respondía):
  // sincronizarHogar busca primero una vivienda existente, así que no crea duplicados.
  useEffect(() => {
    if (!CONECTADO || !authLista || !conSesion || !hogar) return
    const reintentar = () => {
      const r = leerRemoto()
      const u = usuarioActual()
      if (!u) return
      if (!r || r.uid !== u.uid || !r.homeId || r.pendiente) void subirHogar(hogar)
    }
    reintentar()
    window.addEventListener('online', reintentar)
    return () => window.removeEventListener('online', reintentar)
  }, [authLista, conSesion, hogar, subirHogar])

  /**
   * Después de iniciar sesión o crear la cuenta en Firebase: perfil y casa desde el servidor.
   * Si el servidor no responde, se entra igual con los datos del dispositivo.
   */
  async function entrarConServidor(uid: string, email: string, nombrePreferido: string, recordar: boolean) {
    let nombreFinal = nombrePreferido
    let hogarFinal = hogar
    try {
      const d = await entrarAlServidor(uid, nombrePreferido)
      nombreFinal = d.nombre
      if (d.otroUsuario) {
        // Los datos guardados eran de otra cuenta: no se mezclan
        for (const k of CLAVES_DEL_HOGAR) {
          try {
            localStorage.removeItem(k)
          } catch {
            /* sin almacenamiento */
          }
        }
        borrarImpacto()
        hogarFinal = null
        setProgreso(PROGRESO_VACIO)
      }
      if (d.hogar && hogarFinal && !leerRemoto()?.pendiente) {
        // El servidor manda en ambientes y tamaño; el distrito sigue en el dispositivo
        hogarFinal = { ...hogarFinal, ambientes: d.hogar.ambientes, personas: d.hogar.personas ?? hogarFinal.personas }
        guardar(HOGAR_KEY, hogarFinal)
      }
      if (!hogarFinal) {
        try {
          localStorage.removeItem(HOGAR_KEY)
        } catch {
          /* sin almacenamiento */
        }
      }
      setHogar(hogarFinal)
      setHogarServidor(d.hogar && !hogarFinal ? d.hogar : null)
    } catch (e) {
      setAvisoSync(
        `Entraste, pero no pudimos conectar con el servidor (${e instanceof Error ? e.message : 'error'}). Tus datos se guardan en este dispositivo.`,
      )
    }
    setUsuario({ nombre: nombreFinal, email })
    guardarSesion(email, recordar)
    setConSesion(true)
    setVolverTras('home')
    ir(hogarFinal ? 'home' : 'setup', { reemplazar: true })
  }

  if (!authLista) {
    return (
      <main className="app-cargando" aria-busy="true">
        <p>Cargando Rikuy…</p>
      </main>
    )
  }

  if (screen === 'register') {
    return (
      <Register
        onRegister={async ({ name, email, password }) => {
          if (CONECTADO) {
            const u = await crearCuenta(name, email, password)
            await entrarConServidor(u.uid, email, name, true)
            return
          }
          // Modo demo: la cuenta queda solo en este dispositivo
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
          if (CONECTADO) return enviarRecuperacion(email)
          // Modo demo: no se envía ningún correo
          await new Promise((r) => setTimeout(r, 900))
        }}
        onBack={() => atras('login')}
      />
    )
  }

  if (screen === 'setup' && conSesion) {
    return (
      <HomeSetup
        nombre={nombre}
        inicial={hogar ?? (hogarServidor ? { ambientes: hogarServidor.ambientes, personas: hogarServidor.personas ?? undefined } : null)}
        onExit={hogar ? () => atras(volverTras) : undefined}
        textoFinal={volverTras === 'profile' ? 'Volver a mi perfil' : 'Ir al inicio'}
        onComplete={(h) => {
          guardar(HOGAR_KEY, h)
          setHogar(h)
          setHogarServidor(null)
          // Se sube al servidor en segundo plano (si falla, queda pendiente)
          void subirHogar(h)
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
        onLive={(a) => {
          setAmbienteInicial(a)
          ir('live', { reemplazar: true })
        }}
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
    return <FeverHelp distrito={hogar.distrito} onBack={() => atras('home')} onVoice={() => ir('voz')} />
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
        conectado={CONECTADO}
        onDeleteData={async () => {
          // En el servidor: archiva la vivienda (el backend todavía no borra la cuenta)
          if (CONECTADO) await archivarHogarRemoto().catch(() => {})
          else borrarRemoto()
          for (const k of [...CLAVES_DEL_HOGAR, USUARIO_KEY]) {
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

  if (screen === 'live' && hogar) {
    return (
      <LiveScan
        hogar={hogar}
        progreso={progreso}
        ambienteInicial={ambienteInicial}
        onProgreso={(p) => {
          guardar(PROGRESO_KEY, p)
          setProgreso(p)
        }}
        onInspect={(ambiente) => {
          setAmbienteInicial(ambiente)
          ir('inspection', { reemplazar: true })
        }}
        onExit={() => volverA('home')}
      />
    )
  }

  if (screen === 'comunidad' && hogar) {
    return (
      <Community
        nombre={nombre}
        hogar={hogar}
        progreso={progreso}
        onHome={() => atras('home')}
        onImpact={() => ir('impacto')}
        onProfile={() => ir('profile')}
        onAlerts={() => ir('alerts')}
        onParticipar={(ambiente) => {
          setAmbienteInicial(ambiente)
          ir('inspection')
        }}
        onModerar={() => ir('panel')}
      />
    )
  }

  if (screen === 'voz' && hogar) {
    return (
      <Voice
        hogar={hogar}
        progreso={progreso}
        onBack={() => atras('home')}
        onRevisar={(ambiente) => {
          setAmbienteInicial(ambiente)
          ir('inspection', { reemplazar: true })
        }}
        onFiebre={() => ir('fever', { reemplazar: true })}
        onAlertas={() => ir('alerts', { reemplazar: true })}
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
        onLive={() => {
          setAmbienteInicial(undefined)
          ir('live')
        }}
        onVoice={() => ir('voz')}
        onCommunity={() => ir('comunidad')}
        onLogout={salir}
        aviso={avisoSync}
        onCloseAviso={() => setAvisoSync(null)}
      />
    )
  }

  return (
    <Login
      emailInicial={usuario.email}
      aviso={avisoLogin}
      onLogin={async ({ email, password, remember }) => {
        setAvisoLogin(null)
        if (CONECTADO) {
          const u = await iniciarSesion(email, password, remember)
          await entrarConServidor(u.uid, email, u.displayName || nombreDesdeCorreo(email), remember)
          return
        }
        // Modo demo: sin servidor, cualquier correo y contraseña válidos entran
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
