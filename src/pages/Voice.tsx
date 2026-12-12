import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react'
import {
  AudioLines,
  Check,
  ChevronLeft,
  ClipboardCheck,
  Loader2,
  Mic,
  Search,
  SendHorizontal,
  Siren,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react'
import frame1 from '../assets/mascota/habla/frame_1.webp'
import frame2 from '../assets/mascota/habla/frame_2.webp'
import frame3 from '../assets/mascota/habla/frame_3.webp'
import frame4 from '../assets/mascota/habla/frame_4.webp'
import frame5 from '../assets/mascota/habla/frame_5.webp'
import frame6 from '../assets/mascota/habla/frame_6.webp'
import { MASCOTA } from '../data/mascotas'
import { MAX_PREGUNTA, MIN_PREGUNTA, preguntarRikuy, registrarHabito, type RespuestaVoz } from '../services/voz'
import { callar, desbloquearVoz, hablar, vozDisponible } from '../utils/hablar'
import { describirAccion, type AccionVoz } from '../utils/intencionVoz'
import { marcarMisionHecha } from '../utils/misionHecha'
import { useAtrasInterno } from '../utils/navegacion'
import type { AmbienteId, Hogar, Progreso } from '../types'
import './Voice.css'

const FRAMES = [frame1, frame2, frame3, frame4, frame5, frame6]
const CLAVE_SILENCIO = 'rikuy:voz-silencio'
const MAX_SEGUNDOS = 30
const TOQUE_CORTO_MS = 350
const ESPERA_FINAL_MS = 1200
const SALUDO = '¡Hola! 👋 Mantén presionado el micrófono y cuéntame qué necesitas.'
const FRASES = [
  'Tengo un cilindro con agua para lavar, ¿qué hago?',
  'Mi hijo tiene fiebre',
  '¿Cómo está el dengue en mi zona?',
  '¿Qué reviso hoy?',
]

type Fase = 'inicio' | 'escuchando' | 'pensando' | 'respondiendo' | 'confirmar' | 'listo'

/* ---------- Reconocimiento de voz (tipos mínimos: no todos los navegadores lo traen) ---------- */
type ResultadoReconocimiento = { isFinal: boolean; 0: { transcript: string } }
type EventoReconocimiento = { resultIndex: number; results: ArrayLike<ResultadoReconocimiento> }
type Reconocedor = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: ((e: EventoReconocimiento) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
}
type ConstructorReconocedor = new () => Reconocedor
const Reconocimiento: ConstructorReconocedor | undefined =
  typeof window !== 'undefined'
    ? ((window as unknown as { SpeechRecognition?: ConstructorReconocedor }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: ConstructorReconocedor }).webkitSpeechRecognition)
    : undefined

type VoiceProps = {
  hogar: Hogar
  progreso: Progreso
  onBack: () => void
  onRevisar: (ambiente: AmbienteId) => void
  onFiebre: () => void
  onAlertas: () => void
}

function leerSilencio() {
  try {
    return localStorage.getItem(CLAVE_SILENCIO) === '1'
  } catch {
    return false
  }
}

export default function Voice({ hogar, progreso, onBack, onRevisar, onFiebre, onAlertas }: VoiceProps) {
  const [fase, setFase] = useState<Fase>('inicio')
  const [globo, setGlobo] = useState(SALUDO)
  const [error, setError] = useState<string | null>(
    Reconocimiento ? null : 'Tu navegador no convierte la voz en texto. Prueba en Chrome o escribe tu pregunta abajo.',
  )
  const [parcial, setParcial] = useState('')
  const [dicho, setDicho] = useState<string | null>(null)
  const [respuesta, setRespuesta] = useState<RespuestaVoz | null>(null)
  const [accion, setAccion] = useState<AccionVoz | null>(null)
  const [habitoHecho, setHabitoHecho] = useState<string | null>(null)
  const [restante, setRestante] = useState(MAX_SEGUNDOS)
  const [hablando, setHablando] = useState(false)
  const [frame, setFrame] = useState(0)
  const [silencio, setSilencio] = useState(leerSilencio)
  const [escrito, setEscrito] = useState('')

  const recRef = useRef<Reconocedor | null>(null)
  const finalRef = useRef('')
  const parcialRef = useRef('')
  const fijoRef = useRef(false) // toque corto: queda escuchando hasta el siguiente toque
  const inicioToqueRef = useRef(0)
  const ignorarSoltarRef = useRef(false)
  const corteRef = useRef<number | null>(null)
  const relojRef = useRef<number | null>(null)
  const vivoRef = useRef(true)
  const pedidoRef = useRef(0)

  // Precarga de los frames y la pantalla abre desde arriba
  useEffect(() => {
    window.scrollTo(0, 0)
    for (const src of FRAMES) {
      const i = new Image()
      i.src = src
    }
  }, [])

  // Mientras la voz habla, alterna los frames cada 120 ms
  useEffect(() => {
    if (!hablando) return // en reposo se muestra el frame 1 (ver `mascota`)
    const id = window.setInterval(() => setFrame((f) => (f + 1) % FRAMES.length), 120)
    return () => window.clearInterval(id)
  }, [hablando])

  const limpiarTiempos = useCallback(() => {
    if (corteRef.current) window.clearTimeout(corteRef.current)
    if (relojRef.current) window.clearInterval(relojRef.current)
    corteRef.current = null
    relojRef.current = null
  }, [])

  // Al salir: detener reconocimiento, voz y micrófono
  useEffect(() => {
    vivoRef.current = true
    return () => {
      vivoRef.current = false
      limpiarTiempos()
      try {
        recRef.current?.abort()
      } catch {
        /* ya detenido */
      }
      recRef.current = null
      callar()
    }
  }, [limpiarTiempos])

  /** Lee el texto si la voz no está silenciada; anima la mascota mientras habla. */
  const decir = useCallback(
    async (texto: string) => {
      if (silencio || !vozDisponible) return
      await hablar(texto, () => vivoRef.current && setHablando(true))
      if (vivoRef.current) setHablando(false)
    },
    [silencio],
  )

  /** Envía la pregunta y muestra la respuesta. */
  const preguntar = useCallback(
    async (texto: string) => {
      const q = texto.trim()
      if (q.length < MIN_PREGUNTA) {
        setFase('inicio')
        setGlobo('No te escuché bien. Mantén presionado el micrófono y vuelve a intentarlo.')
        return
      }
      const pedido = ++pedidoRef.current
      setDicho(q.slice(0, MAX_PREGUNTA))
      setRespuesta(null)
      setAccion(null)
      setHabitoHecho(null)
      setFase('pensando')
      const r = await preguntarRikuy(q, hogar, progreso)
      if (!vivoRef.current || pedido !== pedidoRef.current) return
      setRespuesta(r)
      setGlobo(r.texto)
      setAccion(r.accion)
      setFase('respondiendo')
      await decir(r.texto)
      if (!vivoRef.current || pedido !== pedidoRef.current) return
      if (r.accion) setFase('confirmar')
    },
    [hogar, progreso, decir],
  )

  /** Detiene la escucha, espera el texto final (hasta 1,2 s) y pregunta. */
  const terminarEscucha = useCallback(() => {
    const rec = recRef.current
    if (!rec) return
    limpiarTiempos()
    fijoRef.current = false
    let enviado = false
    const enviar = () => {
      if (enviado) return
      enviado = true
      recRef.current = null
      const texto = (finalRef.current + ' ' + parcialRef.current).trim()
      void preguntar(texto)
    }
    rec.onend = enviar
    window.setTimeout(enviar, ESPERA_FINAL_MS)
    try {
      rec.stop()
    } catch {
      enviar()
    }
  }, [limpiarTiempos, preguntar])

  const empezarEscucha = useCallback(() => {
    if (!Reconocimiento) return
    desbloquearVoz()
    callar()
    setHablando(false)
    setError(null)
    finalRef.current = ''
    parcialRef.current = ''
    setParcial('')
    pedidoRef.current++ // descarta respuestas en curso
    const rec = new Reconocimiento()
    rec.lang = 'es-PE'
    rec.interimResults = true
    rec.continuous = true
    rec.onresult = (e) => {
      let interino = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalRef.current += ' ' + r[0].transcript
        else interino += r[0].transcript
      }
      parcialRef.current = interino
      setParcial((finalRef.current + ' ' + interino).trim())
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setError('No tengo permiso para usar el micrófono. Actívalo en la configuración del navegador o escribe tu pregunta abajo.')
      } else if (e.error === 'no-speech') {
        setError('No escuché nada. Acércate al celular y vuelve a intentarlo.')
      } else if (e.error !== 'aborted') {
        setError('No pude escucharte bien. Inténtalo otra vez o escribe tu pregunta abajo.')
      }
      limpiarTiempos()
      fijoRef.current = false
      recRef.current = null
      setFase('inicio')
    }
    rec.onend = () => {
      // Terminó solo (silencio largo): se envía lo que haya
      if (recRef.current === rec) terminarEscucha()
    }
    try {
      rec.start()
    } catch {
      setError('No pude abrir el micrófono. Inténtalo otra vez.')
      return
    }
    recRef.current = rec
    setFase('escuchando')
    setRestante(MAX_SEGUNDOS)
    const t0 = Date.now()
    relojRef.current = window.setInterval(
      () => setRestante(Math.max(0, MAX_SEGUNDOS - Math.floor((Date.now() - t0) / 1000))),
      250,
    )
    corteRef.current = window.setTimeout(() => terminarEscucha(), MAX_SEGUNDOS * 1000)
  }, [limpiarTiempos, terminarEscucha])

  /* ---------- Micrófono: mantener presionado, toque corto o teclado ---------- */
  function alPresionar(e: PointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 || fase === 'pensando') return
    e.preventDefault()
    if (recRef.current && fijoRef.current) {
      // Segundo toque del modo "toque corto": termina
      ignorarSoltarRef.current = true
      terminarEscucha()
      return
    }
    ignorarSoltarRef.current = false
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* sin captura */
    }
    inicioToqueRef.current = Date.now()
    empezarEscucha()
  }

  function alSoltar() {
    if (ignorarSoltarRef.current) {
      ignorarSoltarRef.current = false
      return
    }
    if (!recRef.current) return
    if (Date.now() - inicioToqueRef.current < TOQUE_CORTO_MS) {
      fijoRef.current = true // sigue escuchando hasta el siguiente toque
      return
    }
    terminarEscucha()
  }

  function alTeclado(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    if (e.repeat || fase === 'pensando') return
    if (recRef.current) terminarEscucha()
    else {
      empezarEscucha()
      fijoRef.current = true
    }
  }

  function alternarSilencio() {
    const nuevo = !silencio
    setSilencio(nuevo)
    try {
      localStorage.setItem(CLAVE_SILENCIO, nuevo ? '1' : '0')
    } catch {
      /* sin almacenamiento */
    }
    if (nuevo) {
      callar()
      setHablando(false)
    }
  }

  function repetirODetener() {
    desbloquearVoz()
    if (hablando) {
      callar()
      setHablando(false)
    } else if (respuesta) void hablar(respuesta.texto, () => setHablando(true)).then(() => vivoRef.current && setHablando(false))
  }

  function confirmar() {
    if (!accion) return
    callar()
    switch (accion.tipo) {
      case 'abrir_revision':
        onRevisar(accion.ambiente)
        return
      case 'abrir_fiebre':
        onFiebre()
        return
      case 'ver_alertas':
        onAlertas()
        return
      case 'marcar_habito': {
        registrarHabito(accion.habito)
        if (accion.misionId) marcarMisionHecha(accion.misionId)
        const texto = '¡Listo! ✅ He marcado el hábito como hecho. ¿En qué más te puedo ayudar?'
        setHabitoHecho(accion.habito)
        setAccion(null)
        setGlobo(texto)
        setFase('listo')
        void decir(texto)
      }
    }
  }

  function ahoraNo() {
    setAccion(null)
    setFase('respondiendo')
  }

  function enviarEscrito(e: FormEvent) {
    e.preventDefault()
    desbloquearVoz()
    const q = escrito.trim()
    if (q.length < MIN_PREGUNTA || fase === 'pensando') return
    setEscrito('')
    setError(null)
    void preguntar(q)
  }

  function probar(frase: string) {
    if (fase === 'pensando' || recRef.current) return
    desbloquearVoz()
    setError(null)
    void preguntar(frase)
  }

  // Botón atrás del celular: si está escuchando, primero deja de escuchar
  useAtrasInterno(() => {
    if (recRef.current) {
      try {
        recRef.current.abort()
      } catch {
        /* ya detenido */
      }
      recRef.current = null
      limpiarTiempos()
      setFase('inicio')
      return true
    }
    return false
  })

  /* ---------- Imagen de la mascota según la fase ---------- */
  const mascota =
    fase === 'confirmar'
      ? MASCOTA.ok
      : fase === 'listo'
        ? MASCOTA.megafono
        : fase === 'escuchando'
          ? FRAMES[1]
          : fase === 'pensando'
            ? FRAMES[4]
            : FRAMES[hablando ? frame : 0]

  const desc = accion ? describirAccion(accion) : null
  const IconoAccion =
    accion?.tipo === 'abrir_fiebre'
      ? Thermometer
      : accion?.tipo === 'ver_alertas'
        ? Siren
        : accion?.tipo === 'abrir_revision'
          ? Search
          : ClipboardCheck

  return (
    <main className="voz">
      <Decoracion />

      <header className="voz__top">
        <button type="button" className="voz__icon-btn" onClick={onBack} aria-label="Volver al inicio">
          <ChevronLeft aria-hidden="true" />
        </button>
        <h1 className="voz__title">
          <AudioLines className="voz__title-icon" aria-hidden="true" /> Habla con Rikuy
        </h1>
        <button
          type="button"
          className="voz__icon-btn"
          onClick={alternarSilencio}
          aria-pressed={silencio}
          aria-label={silencio ? 'Activar la voz de Rikuy' : 'Silenciar la voz de Rikuy'}
        >
          {silencio ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </button>
      </header>

      <section className="voz__escena">
        <div className={`voz__globo voz__globo--${fase}`} aria-live="polite">
          {fase === 'escuchando' ? (
            <span className="voz__ondas" aria-label="Escuchando">
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} style={{ animationDelay: `${i * 0.09}s` }} />
              ))}
            </span>
          ) : fase === 'pensando' ? (
            <span className="voz__puntos" aria-label="Pensando">
              <span />
              <span />
              <span />
            </span>
          ) : fase === 'confirmar' && desc ? (
            <>
              <span className="voz__globo-previo">{globo}</span>
              <strong className="voz__globo-pregunta">{desc.pregunta}</strong>
            </>
          ) : (
            <span>{globo}</span>
          )}
        </div>
        <img className="voz__mascota" src={mascota} alt="" width={380} height={392} />
      </section>

      {dicho && fase !== 'escuchando' && (
        <p className="voz__tu">
          <span>Tú:</span> «{dicho}»
        </p>
      )}

      {fase === 'confirmar' && desc && (
        <div className="voz__card" role="group" aria-label="Acción sugerida">
          <span className="voz__card-icon">
            <IconoAccion aria-hidden="true" />
          </span>
          <p className="voz__card-text">{desc.tarjeta}</p>
          <div className="voz__card-btns">
            <button type="button" className="btn btn--outline" onClick={ahoraNo}>
              Ahora no
            </button>
            <button type="button" className="btn btn--primary" onClick={confirmar}>
              {desc.boton}
            </button>
          </div>
        </div>
      )}

      {fase === 'listo' && habitoHecho && (
        <div className="voz__card voz__card--ok" role="status">
          <span className="voz__check">
            <Check aria-hidden="true" />
          </span>
          <div>
            <p className="voz__card-title">Hábito registrado</p>
            <p className="voz__card-text">{habitoHecho}</p>
          </div>
        </div>
      )}

      {(fase === 'respondiendo' || fase === 'confirmar' || fase === 'listo') && respuesta && !silencio && vozDisponible && (
        <button
          type="button"
          className={`voz__audio${hablando ? ' voz__audio--on' : ''}`}
          onClick={repetirODetener}
          aria-label={hablando ? 'Detener la voz' : 'Escuchar otra vez'}
        >
          <Volume2 aria-hidden="true" />
          <span className="voz__audio-ondas" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i} style={{ animationDelay: `${(i % 5) * 0.11}s` }} />
            ))}
          </span>
          <span className="voz__audio-text">{hablando ? 'Detener' : 'Repetir'}</span>
        </button>
      )}

      <div className="voz__mic-zona">
        <button
          type="button"
          className={`voz__mic voz__mic--${fase === 'escuchando' ? 'on' : fase === 'pensando' ? 'carga' : 'off'}`}
          onPointerDown={alPresionar}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
          onKeyDown={alTeclado}
          onContextMenu={(e) => e.preventDefault()}
          disabled={!Reconocimiento || fase === 'pensando'}
          aria-label={fase === 'escuchando' ? 'Dejar de escuchar y enviar' : 'Mantén presionado para hablar'}
        >
          {fase === 'escuchando' && (
            <>
              <span className="voz__anillo" aria-hidden="true" />
              <span className="voz__anillo voz__anillo--2" aria-hidden="true" />
            </>
          )}
          {fase === 'pensando' ? <Loader2 className="spin" aria-hidden="true" /> : <Mic aria-hidden="true" />}
        </button>
        <p className="voz__ayuda" aria-live="polite">
          {fase === 'escuchando'
            ? `Te estoy escuchando… Sigue hablando · ${restante} s`
            : fase === 'pensando'
              ? 'Pensando…'
              : 'Mantén presionado para hablar'}
        </p>
        {fase === 'escuchando' && parcial && <p className="voz__parcial">{parcial}</p>}
        {error && (
          <p className="voz__error" role="alert">
            {error}
          </p>
        )}
      </div>

      {respuesta && (fase === 'respondiendo' || fase === 'confirmar' || fase === 'listo') && (
        <section className="voz__fuentes" aria-label="De dónde sale la respuesta">
          {respuesta.avisoDemo && <p className="voz__demo">{respuesta.avisoDemo}</p>}
          <p className="voz__origen">
            {respuesta.origen === 'ia'
              ? 'Respuesta generada por IA (Gemma) con fuentes oficiales'
              : respuesta.origen === 'norma'
                ? 'Texto de la norma oficial del Minsa'
                : 'Respuesta de ejemplo'}
          </p>
          {respuesta.completo && (
            <details className="voz__completo">
              <summary>Ver respuesta completa</summary>
              <p>{respuesta.completo}</p>
            </details>
          )}
          {respuesta.fuentes.length > 0 && (
            <ul>
              {respuesta.fuentes.map((f) => (
                <li key={f.id}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer">
                    {f.texto}
                  </a>
                </li>
              ))}
            </ul>
          )}
          {respuesta.aviso && <p className="voz__notice">{respuesta.aviso}</p>}
        </section>
      )}

      <section className="voz__prueba" aria-labelledby="voz-prueba">
        <h2 id="voz-prueba">Prueba decir</h2>
        <div className="voz__chips">
          {FRASES.map((f) => (
            <button key={f} type="button" className="voz__chip" onClick={() => probar(f)} disabled={fase === 'pensando'}>
              «{f}»
            </button>
          ))}
        </div>
      </section>

      <form className="voz__escribir" onSubmit={enviarEscrito}>
        <label htmlFor="voz-texto">¿Prefieres escribir?</label>
        <div className="voz__escribir-fila">
          <input
            id="voz-texto"
            type="text"
            value={escrito}
            maxLength={MAX_PREGUNTA}
            onChange={(e) => setEscrito(e.target.value)}
            placeholder="Escribe tu pregunta"
            autoComplete="off"
          />
          <button
            type="submit"
            className="voz__enviar"
            aria-label="Enviar pregunta"
            disabled={escrito.trim().length < MIN_PREGUNTA || fase === 'pensando'}
          >
            <SendHorizontal aria-hidden="true" />
          </button>
        </div>
      </form>

      <p className="voz__nota">
        Rikuy responde con la norma técnica del Minsa (NTS 211) y Gemma. Tu navegador convierte la voz en texto; el audio
        no se guarda. Rikuy no receta medicamentos.
      </p>
    </main>
  )
}

/** Hojas verdes decorativas y colina de fondo. */
function Decoracion() {
  return (
    <div className="voz__deco" aria-hidden="true">
      <svg className="voz__hoja voz__hoja--1" viewBox="0 0 60 90">
        <path d="M30 2C8 30 6 62 30 88 54 62 52 30 30 2Z" />
        <path className="voz__nervio" d="M30 10v74" />
      </svg>
      <svg className="voz__hoja voz__hoja--2" viewBox="0 0 60 90">
        <path d="M30 2C8 30 6 62 30 88 54 62 52 30 30 2Z" />
        <path className="voz__nervio" d="M30 10v74" />
      </svg>
      <svg className="voz__hoja voz__hoja--3" viewBox="0 0 60 90">
        <path d="M30 2C8 30 6 62 30 88 54 62 52 30 30 2Z" />
        <path className="voz__nervio" d="M30 10v74" />
      </svg>
      <div className="voz__colina" />
    </div>
  )
}
