import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Camera,
  Check,
  ChevronLeft,
  CircleStop,
  Droplets,
  Loader2,
  PackageOpen,
  Radio,
  ScanEye,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import { AMBIENTE_POR_ID } from '../data/ambientes'
import { MASCOTA } from '../data/mascotas'
import { useInspeccionServidor } from '../hooks/useInspeccionServidor'
import {
  abrirSesionLive,
  obtenerCredencial,
  type EstadoLive,
  type HallazgoLive,
  type SesionLive,
} from '../services/live'
import { ReproductorPcm } from '../utils/audioPcm'
import { mensajeDeError } from '../utils/errores'
import { marcarConHallazgos, marcarLimpio } from '../utils/progreso'
import { useAtrasInterno } from '../utils/navegacion'
import type { AmbienteId, Hogar, Progreso } from '../types'
import './HomeSetup.css'
import './inspeccion/Inspection.css'
import './LiveScan.css'

type Fase = 'intro' | 'conectando' | 'vivo' | 'resumen'

type LiveScanProps = {
  hogar: Hogar
  progreso: Progreso
  ambienteInicial?: AmbienteId
  onProgreso: (p: Progreso) => void
  /** Revisar con foto (para corregir y verificar) */
  onInspect: (ambiente: AmbienteId) => void
  onExit: () => void
}

const ETIQUETA: Record<EstadoLive, string> = {
  con_agua: 'Con agua',
  destapado: 'Destapado',
  incierto: 'Revisar',
  sin_riesgo: 'Sin riesgo',
}

/** Una imagen por segundo: es lo máximo que acepta Gemini Live */
const MS_ENTRE_FOTOS = 1000
/** Lado mayor de cada imagen enviada (menos datos, misma utilidad) */
const LADO_FOTO = 640
/**
 * Gemini Live no reacciona solo a las imágenes: responde cuando la persona habla o escribe.
 * Cada cierto número de cuadros se le pide (en silencio, sin mostrarlo) que revise la imagen actual.
 */
const CUADROS_ENTRE_RECORDATORIOS = 4
const RECORDATORIO =
  '(Revisa la imagen de la cámara ahora. Si ves un criadero nuevo, repórtalo con reportar_criadero y dilo en una frase. Si no ves nada nuevo, no digas nada.)'

export default function LiveScan({ hogar, progreso, ambienteInicial, onProgreso, onInspect, onExit }: LiveScanProps) {
  const primerPendiente = hogar.ambientes.find((id) => progreso.estados[id] !== 'limpio')
  const [ambiente, setAmbiente] = useState<AmbienteId>(ambienteInicial ?? primerPendiente ?? hogar.ambientes[0])
  const [fase, setFase] = useState<Fase>('intro')
  const [demo, setDemo] = useState(false)
  const [texto, setTexto] = useState('')
  const [hablando, setHablando] = useState(false)
  const [hallazgos, setHallazgos] = useState<HallazgoLive[]>([])
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [silencio, setSilencio] = useState(false)
  const [segundos, setSegundos] = useState(0)
  /** Pide confirmar antes de dar un ambiente por limpio: la IA puede no haber visto todo */
  const [confirmarLimpio, setConfirmarLimpio] = useState(false)

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const sesionRef = useRef<SesionLive | null>(null)
  const fotosRef = useRef<number>(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioRef = useRef<ReproductorPcm | null>(null)
  const nuevoTurnoRef = useRef(true)
  const silencioRef = useRef(false)
  /** Rikuy está hablando (no se le interrumpe con recordatorios) */
  const hablandoRef = useRef(false)
  const cuadrosRef = useRef(0)
  const servidor = useInspeccionServidor('live')

  const nombre = AMBIENTE_POR_ID[ambiente].nombre

  /** Apaga cámara, envío de fotos, sesión y audio */
  const apagar = useCallback(() => {
    window.clearInterval(fotosRef.current)
    sesionRef.current?.cerrar()
    sesionRef.current = null
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    audioRef.current?.cerrar()
    audioRef.current = null
  }, [])

  useEffect(() => apagar, [apagar])

  // Reloj del escaneo
  useEffect(() => {
    if (fase !== 'vivo') return
    const inicio = Date.now()
    const id = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 500)
    return () => window.clearInterval(id)
  }, [fase])

  // Botón atrás del celular: durante el escaneo, primero termina
  useAtrasInterno(() => {
    if (fase === 'vivo' || fase === 'conectando') {
      terminar()
      return true
    }
    return false
  })

  /** Toma un cuadro del video, lo reduce y lo envía como JPEG */
  function enviarCuadro() {
    const v = videoRef.current
    const s = sesionRef.current
    if (!v || !s || v.readyState < 2 || !v.videoWidth) return
    const k = Math.min(1, LADO_FOTO / Math.max(v.videoWidth, v.videoHeight))
    const c = (canvasRef.current ??= document.createElement('canvas'))
    c.width = Math.round(v.videoWidth * k)
    c.height = Math.round(v.videoHeight * k)
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height)
    s.enviarFoto(c.toDataURL('image/jpeg', 0.6).split(',')[1] ?? '')
    cuadrosRef.current++
    if (!s.demo && cuadrosRef.current % CUADROS_ENTRE_RECORDATORIOS === 0 && !hablandoRef.current) {
      s.enviarTexto(RECORDATORIO)
    }
  }

  async function empezar() {
    // Cada escaneo es una inspección nueva (la anterior, si quedó sin guardar, se cancela)
    servidor.reiniciar()
    setError(null)
    setAviso(null)
    setTexto('')
    setHallazgos([])
    setSegundos(0)

    // Audio: se prepara con el toque de la persona (los navegadores lo exigen)
    const audio = new ReproductorPcm()
    audio.preparar()
    audio.onSonando = (sonando) => {
      hablandoRef.current = sonando
      setHablando(sonando)
    }
    cuadrosRef.current = 0
    audioRef.current = audio

    // 1) Cámara trasera
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('La cámara necesita una conexión segura (https). Abre la app publicada o en localhost.')
      return
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
    } catch (e) {
      const n = (e as { name?: string })?.name
      setError(
        n === 'NotAllowedError'
          ? 'No tengo permiso para usar la cámara. Actívalo en tu navegador e inténtalo otra vez.'
          : 'No encontramos una cámara en este dispositivo.',
      )
      return
    }
    setFase('conectando')

    // 2) Autorización y registro de la inspección en el servidor (modalidad "live")
    const r = await servidor.preparar(ambiente)
    if (r.tipo === 'rechazado') {
      apagar()
      setFase('intro')
      setError('Sin tu autorización no podemos analizar la cámara con IA.')
      return
    }
    if (r.tipo === 'sin-servidor') setAviso(`No pudimos registrar el escaneo en el servidor (${r.mensaje}).`)

    // 3) Sesión con Gemini Live (o demo)
    try {
      const cred = await obtenerCredencial(servidor.idActual())
      const sesion = await abrirSesionLive(cred, nombre, {
        onConectado: () => setFase('vivo'),
        onTexto: (parte) => {
          // Se decide fuera del actualizador (React puede llamarlo dos veces en desarrollo)
          const nuevo = nuevoTurnoRef.current
          nuevoTurnoRef.current = false
          setTexto((t) => (nuevo ? parte.trimStart() : t + parte))
        },
        onTextoSeguro: (t) => {
          audioRef.current?.callar()
          setTexto(t)
        },
        onFinTurno: () => {
          nuevoTurnoRef.current = true
        },
        onHallazgo: (h) =>
          setHallazgos((lista) =>
            lista.some((x) => x.objeto.toLowerCase() === h.objeto.toLowerCase()) ? lista : [...lista, h],
          ),
        onAudio: (b64) => {
          if (!silencioRef.current) audioRef.current?.reproducir(b64)
        },
        onInterrumpido: () => audioRef.current?.callar(),
        onCerrado: (motivo) => {
          if (!sesionRef.current) return
          sesionRef.current = null
          window.clearInterval(fotosRef.current)
          setAviso(`Se cerró la conexión con Gemini${motivo ? ` (${motivo})` : ''}. Revisa el resumen.`)
          setFase('resumen')
          streamRef.current?.getTracks().forEach((t) => t.stop())
        },
      })
      sesionRef.current = sesion
      setDemo(sesion.demo)
      if (videoRef.current) videoRef.current.srcObject = streamRef.current
      fotosRef.current = window.setInterval(enviarCuadro, MS_ENTRE_FOTOS)
    } catch (e) {
      apagar()
      setFase('intro')
      setError(mensajeDeError(e, `No pudimos conectar con Gemini Live (${e instanceof Error ? e.message : 'error'}).`))
    }
  }

  // El <video> aparece recién al pasar a "conectando": se le asigna la cámara cuando existe
  useEffect(() => {
    if ((fase === 'conectando' || fase === 'vivo') && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) videoRef.current.srcObject = streamRef.current
    }
  }, [fase])

  function terminar() {
    apagar()
    setHablando(false)
    setFase('resumen')
  }

  /** Guarda el resultado en el avance de la casa */
  function guardar(ir: 'inicio' | 'corregir') {
    const criaderos = hallazgos.filter((h) => h.estado !== 'sin_riesgo').length
    if (criaderos > 0) onProgreso(marcarConHallazgos(progreso, ambiente, criaderos))
    else onProgreso(marcarLimpio(progreso, ambiente))
    servidor.terminar(criaderos > 0 ? 'pending_actions' : 'clean')
    if (ir === 'corregir') onInspect(ambiente)
    else onExit()
  }

  function alternarSilencio() {
    const nuevo = !silencio
    setSilencio(nuevo)
    silencioRef.current = nuevo
    if (nuevo) audioRef.current?.callar()
  }

  const criaderos = hallazgos.filter((h) => h.estado !== 'sin_riesgo')
  const enCamara = fase === 'conectando' || fase === 'vivo'

  return (
    <main className={`live live--${fase}`}>
      {/* ---------- Cámara a pantalla completa ---------- */}
      {enCamara && (
        <div className="live__camara">
          <video ref={videoRef} className="live__video" autoPlay playsInline muted />
          <span className="live__marco" aria-hidden="true" />

          <header className="live__top">
            <button type="button" className="live__icono" onClick={terminar} aria-label="Terminar escaneo">
              <ChevronLeft aria-hidden="true" />
            </button>
            <p className="live__titulo">
              {nombre}
              <span className={`live__estado ${fase === 'vivo' ? 'live__estado--on' : ''}`}>
                <i aria-hidden="true" />
                {fase === 'conectando' ? 'Conectando…' : demo ? 'Demo' : 'En vivo'}
                {fase === 'vivo' && <b>{formatoTiempo(segundos)}</b>}
              </span>
            </p>
            <button
              type="button"
              className="live__icono"
              onClick={alternarSilencio}
              aria-pressed={silencio}
              aria-label={silencio ? 'Activar la voz de Rikuy' : 'Silenciar la voz de Rikuy'}
            >
              {silencio ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            </button>
          </header>

          <div className="live__abajo">
            {hallazgos.length > 0 && (
              <ul className="live__chips" aria-label="Criaderos encontrados">
                {hallazgos.map((h) => (
                  <li key={h.id} className={`live__chip live__chip--${h.estado}`}>
                    <IconoEstado estado={h.estado} /> {h.objeto}
                  </li>
                ))}
              </ul>
            )}

            <div className="live__rikuy" aria-live="polite">
              <img
                src={MASCOTA.lupa}
                alt=""
                aria-hidden="true"
                className={`live__mascota ${hablando ? 'live__mascota--habla' : ''}`}
              />
              <p className="live__globo">
                {fase === 'conectando' ? (
                  <>
                    <Loader2 className="spin" aria-hidden="true" /> Conectando con Rikuy…
                  </>
                ) : (
                  texto || 'Te estoy mirando. Recorre despacio y apunta a baldes, bidones, llantas y macetas.'
                )}
              </p>
            </div>

            {aviso && <p className="live__aviso">{aviso}</p>}

            <button type="button" className="live__terminar" onClick={terminar}>
              <CircleStop aria-hidden="true" /> Terminar
              {criaderos.length > 0 && <span className="live__cuenta">{criaderos.length}</span>}
            </button>
          </div>
        </div>
      )}

      {/* ---------- Antes de empezar ---------- */}
      {fase === 'intro' && (
        <div className="live__wrap">
          <header className="setup__header">
            <button type="button" className="back-btn back-btn--inline" onClick={onExit} aria-label="Volver">
              <ChevronLeft aria-hidden="true" />
            </button>
            <h1 className="setup__title">Escaneo en vivo</h1>
            <span className="setup__header-spacer" />
          </header>

          <section className="live-intro">
            <img src={MASCOTA.binoculares} alt="" aria-hidden="true" className="live-intro__mascota" />
            <div>
              <h2 className="live-intro__titulo">Recorre tu casa con la cámara</h2>
              <p className="live-intro__texto">
                Rikuy mira en tiempo real y te avisa, con su voz, cada recipiente que pueda criar zancudos.
              </p>
            </div>
          </section>

          <p className="live-intro__label">¿Qué ambiente vas a recorrer?</p>
          <div className="live-intro__ambientes" role="radiogroup" aria-label="Ambiente">
            {hogar.ambientes.map((id) => {
              const A = AMBIENTE_POR_ID[id]
              const Icon = A.icon
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={ambiente === id}
                  className={`live-amb ${ambiente === id ? 'live-amb--on' : ''}`}
                  onClick={() => setAmbiente(id)}
                >
                  <Icon aria-hidden="true" /> {A.nombre}
                </button>
              )
            })}
          </div>

          <ul className="live-intro__tips">
            <li>
              <ScanEye aria-hidden="true" /> Camina despacio y apunta a cada rincón.
            </li>
            <li>
              <ShieldCheck aria-hidden="true" /> Evita grabar personas y documentos. Rikuy no guarda el video.
            </li>
            <li>
              <Radio aria-hidden="true" /> Usa wifi o datos: se envía una imagen por segundo.
            </li>
          </ul>

          {error && (
            <p className="login__error" role="alert">
              {error}
            </p>
          )}

          <div className="setup__footer">
            <button type="button" className="btn btn--primary" onClick={() => void empezar()}>
              <Camera aria-hidden="true" /> Empezar escaneo
            </button>
          </div>
        </div>
      )}

      {/* ---------- Resumen ---------- */}
      {fase === 'resumen' && (
        <div className="live__wrap">
          <header className="setup__header">
            <button type="button" className="back-btn back-btn--inline" onClick={onExit} aria-label="Volver">
              <ChevronLeft aria-hidden="true" />
            </button>
            <h1 className="setup__title">Resumen del escaneo</h1>
            <span className="setup__header-spacer" />
          </header>

          <section className="live-res">
            <img
              src={criaderos.length ? MASCOTA.alerta : MASCOTA.ok}
              alt=""
              aria-hidden="true"
              className="live-res__mascota"
            />
            <div>
              <p className="live-res__ambiente">{nombre}</p>
              <h2 className="live-res__titulo">
                {criaderos.length === 0
                  ? 'No vi criaderos'
                  : `${criaderos.length} ${criaderos.length === 1 ? 'posible criadero' : 'posibles criaderos'}`}
              </h2>
              {demo && <p className="live-res__demo">Resultado de ejemplo (modo demo)</p>}
            </div>
          </section>

          {aviso && <p className="insp__aviso">{aviso}</p>}

          {hallazgos.length > 0 && (
            <ul className="live-res__lista">
              {hallazgos.map((h) => (
                <li key={h.id} className="live-res__item">
                  <span className={`live-res__icono live-res__icono--${h.estado}`}>
                    <IconoEstado estado={h.estado} />
                  </span>
                  <span className="live-res__body">
                    <strong>{h.objeto}</strong>
                    <span className={`live-res__estado live-res__estado--${h.estado}`}>{ETIQUETA[h.estado]}</span>
                    <span className="live-res__consejo">{h.consejo}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          <p className="live-res__nota">
            {criaderos.length > 0
              ? 'Corrige cada uno y luego verifica con una foto: así se suma a tu impacto.'
              : 'Si quieres más seguridad, revisa también con una foto.'}
          </p>

          <div className="setup__footer live-res__botones">
            {criaderos.length > 0 ? (
              <button type="button" className="btn btn--primary" onClick={() => guardar('corregir')}>
                <Check aria-hidden="true" /> Corregir y verificar con foto
              </button>
            ) : (
              <button type="button" className="btn btn--primary" onClick={() => setConfirmarLimpio(true)}>
                <Check aria-hidden="true" /> Marcar {nombre.toLowerCase()} como limpio
              </button>
            )}
            <button
              type="button"
              className="btn btn--outline"
              onClick={() => (criaderos.length > 0 ? guardar('inicio') : setConfirmarLimpio(true))}
            >
              Guardar y volver al inicio
            </button>
            <button type="button" className="link" onClick={() => setFase('intro')}>
              Escanear otra vez
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmarLimpio}
        titulo={`¿Seguro que tu ${nombre.toLowerCase()} está limpio?`}
        confirmar="Sí, está limpio"
        cancelar="Revisar otra vez"
        onConfirm={() => {
          setConfirmarLimpio(false)
          guardar('inicio')
        }}
        onCancel={() => setConfirmarLimpio(false)}
      >
        <p>
          Es por la seguridad de tu familia: Rikuy solo revisa lo que la cámara alcanzó a ver y{' '}
          <b>puede pasar por alto un criadero</b>.
        </p>
        <ul className="insp-consent">
          <li>Mira dentro de baldes, bidones, floreros y platos de macetas.</li>
          <li>Revisa sumideros, canaletas y rincones con poca luz.</li>
          <li>Si tienes dudas, revisa también con una foto.</li>
        </ul>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!servidor.pedido}
        titulo="¿Autorizas el escaneo en vivo?"
        confirmar="Sí, autorizo"
        cancelar="Ahora no"
        onConfirm={() => servidor.pedido?.responder(true)}
        onCancel={() => servidor.pedido?.responder(false)}
      >
        <p>
          Mientras escaneas, la cámara envía <b>una imagen por segundo</b> a la inteligencia artificial de Google
          (Gemini) <b>solo para encontrar recipientes</b> que puedan criar zancudos.
        </p>
        <ul className="insp-consent">
          <li>Rikuy no graba ni guarda el video, ni en tu celular ni en el servidor.</li>
          <li>Apunta a objetos: evita personas, rostros y documentos.</li>
          <li>Puedes retirar tu autorización cuando quieras en Mi perfil.</li>
        </ul>
        <p className="insp-consent__version">Aviso de privacidad, versión {servidor.pedido?.version}</p>
      </ConfirmDialog>
    </main>
  )
}

function IconoEstado({ estado }: { estado: EstadoLive }) {
  if (estado === 'con_agua') return <Droplets aria-hidden="true" />
  if (estado === 'destapado') return <PackageOpen aria-hidden="true" />
  if (estado === 'sin_riesgo') return <Check aria-hidden="true" />
  return <ScanEye aria-hidden="true" />
}

function formatoTiempo(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
