/**
 * Escaneo en vivo con Gemini Live: la cámara envía 1 imagen por segundo y Rikuy avisa
 * (con voz y texto) cada posible criadero que ve.
 *
 * De dónde sale la credencial, en este orden:
 *  1. Backend: POST /api/live/session → token efímero de un solo uso (lo correcto en producción).
 *     Ver docs/CONTRATO_LIVE.md. El backend v0.3.0 todavía no tiene esta ruta.
 *  2. Solo en `npm run dev`: VITE_GEMINI_DEV_API_KEY (para probar en tu computadora).
 *  3. Si no hay ninguna: MODO DEMO con hallazgos de ejemplo.
 *
 * El SDK @google/genai se carga solo cuando se abre el escaneo (no pesa en el resto de la app).
 */
import { ApiError } from './api'
import { CONECTADO, usuarioActual } from './firebase'
import { PROHIBIDO } from './mision'
import { pedirSesionLive } from './rikuy'

export const MODELO_LIVE = import.meta.env.VITE_GEMINI_LIVE_MODEL?.trim() || 'gemini-3.8-live'

export type Credencial = { tipo: 'token' | 'dev'; clave: string; modelo: string }

export type EstadoLive = 'con_agua' | 'destapado' | 'incierto' | 'sin_riesgo'
export type HallazgoLive = { id: string; objeto: string; estado: EstadoLive; consejo: string }

export type EventosLive = {
  onConectado: () => void
  /** Texto de lo que dice Rikuy (llega por partes) */
  onTexto: (parte: string) => void
  /** Reemplaza todo el texto del turno (filtro de seguridad) */
  onTextoSeguro: (texto: string) => void
  /** Rikuy terminó de hablar (fin del turno) */
  onFinTurno: () => void
  onHallazgo: (h: HallazgoLive) => void
  /** Audio PCM 24 kHz en base64 */
  onAudio: (base64: string) => void
  /** La persona habló encima: cortar el audio */
  onInterrumpido: () => void
  onCerrado: (motivo?: string) => void
}

export type SesionLive = {
  demo: boolean
  enviarFoto: (jpegBase64: string) => void
  enviarTexto: (texto: string) => void
  cerrar: () => void
}

/** Busca la credencial. Devuelve null si no hay ninguna (modo demo). */
export async function obtenerCredencial(inspectionId: string | null): Promise<Credencial | null> {
  if (CONECTADO && usuarioActual() && inspectionId) {
    try {
      const s = await pedirSesionLive(inspectionId)
      if (s?.token) return { tipo: 'token', clave: s.token, modelo: s.model || MODELO_LIVE }
    } catch (e) {
      // La ruta todavía no existe en el backend: se sigue con la clave de desarrollo o el demo
      const sinRuta = e instanceof ApiError && ['route_not_found', 'method_not_allowed', 'http_404', 'http_405'].includes(e.codigo)
      if (!sinRuta) throw e
    }
  }
  const dev = import.meta.env.DEV ? import.meta.env.VITE_GEMINI_DEV_API_KEY?.trim() : ''
  if (dev) return { tipo: 'dev', clave: dev, modelo: MODELO_LIVE }
  return null
}

/** Instrucciones para el modelo. Con token efímero, el backend fija las suyas (estas se ignoran). */
export function instruccionLive(ambiente: string) {
  return [
    'Eres Rikuy, una mascota amable que ayuda a familias peruanas a prevenir el dengue en casa.',
    `La persona recorre su ${ambiente.toLowerCase()} con la cámara del celular. Recibes 1 imagen por segundo.`,
    'Busca solo posibles criaderos del zancudo Aedes aegypti: recipientes con agua (baldes, bidones, tanques,',
    'llantas, floreros, platos de macetas, botellas, canaletas, charcos) o recipientes destapados.',
    'Cada vez que veas un criadero NUEVO, llama a la función reportar_criadero una sola vez por objeto',
    'y dilo en voz alta en una frase corta con la acción concreta (vaciar, escobillar, tapar, voltear, eliminar).',
    'Si no ves nada nuevo, no hables. No repitas objetos ya reportados.',
    'Habla en español peruano sencillo, tuteando, con frases cortas.',
    'Nunca recomiendes medicamentos, dosis ni remedios. Si mencionan fiebre o síntomas, di que acudan al',
    'establecimiento de salud. No describas personas, rostros ni documentos; si aparecen, ignóralos.',
  ].join(' ')
}

const ESTADOS: EstadoLive[] = ['con_agua', 'destapado', 'incierto', 'sin_riesgo']

/** Valida lo que reporta el modelo antes de mostrarlo. */
export function validarHallazgo(args: unknown): HallazgoLive | null {
  const a = (args ?? {}) as Record<string, unknown>
  const objeto = typeof a.objeto === 'string' ? a.objeto.replace(/\s+/g, ' ').trim().slice(0, 60) : ''
  if (!objeto || PROHIBIDO.test(objeto)) return null
  const estado = ESTADOS.includes(a.estado as EstadoLive) ? (a.estado as EstadoLive) : 'incierto'
  let consejo = typeof a.consejo === 'string' ? a.consejo.replace(/\s+/g, ' ').trim().slice(0, 160) : ''
  if (PROHIBIDO.test(consejo) || /https?:|[<>{}]/.test(consejo)) consejo = ''
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    objeto: objeto.charAt(0).toUpperCase() + objeto.slice(1),
    estado,
    consejo: consejo || 'Vacíalo, escobíllalo y tápalo o guárdalo boca abajo.',
  }
}

/** Abre la sesión con Gemini Live, o una sesión de demostración si no hay credencial. */
export async function abrirSesionLive(cred: Credencial | null, ambiente: string, ev: EventosLive): Promise<SesionLive> {
  if (!cred) return sesionDemo(ambiente, ev)

  const { GoogleGenAI, Modality, Type } = await import('@google/genai')
  // Los tokens efímeros del backend solo funcionan con la API v1alpha (lo exige el SDK de Gemini)
  const ai = new GoogleGenAI({
    apiKey: cred.clave,
    httpOptions: { apiVersion: cred.tipo === 'token' ? 'v1alpha' : 'v1beta' },
  })

  let abierta = true
  let textoTurno = ''
  // La sesión se asigna después de conectar; las respuestas a herramientas pueden llegar antes
  let sesion: Awaited<ReturnType<typeof ai.live.connect>> | null = null
  const pendientes: { id?: string; name?: string }[] = []

  const responder = (fc: { id?: string; name?: string }) => {
    const r = { functionResponses: [{ id: fc.id, name: fc.name, response: { ok: true } }] }
    if (sesion) sesion.sendToolResponse(r)
    else pendientes.push(fc)
  }

  sesion = await ai.live.connect({
    model: cred.modelo,
    config: {
      responseModalities: [Modality.AUDIO],
      outputAudioTranscription: {},
      systemInstruction: instruccionLive(ambiente),
      tools: [
        {
          functionDeclarations: [
            {
              name: 'reportar_criadero',
              description: 'Reporta un posible criadero de zancudos visto en la cámara.',
              parameters: {
                type: Type.OBJECT,
                properties: {
                  objeto: { type: Type.STRING, description: 'Qué objeto es, por ejemplo "Balde azul con agua".' },
                  estado: { type: Type.STRING, enum: ESTADOS, description: 'Estado del recipiente.' },
                  consejo: { type: Type.STRING, description: 'Acción concreta en una frase.' },
                },
                required: ['objeto', 'estado', 'consejo'],
              },
            },
          ],
        },
      ],
    },
    callbacks: {
      onopen: () => ev.onConectado(),
      onmessage: (m) => {
        for (const fc of m.toolCall?.functionCalls ?? []) {
          if (fc.name === 'reportar_criadero') {
            const h = validarHallazgo(fc.args)
            if (h) ev.onHallazgo(h)
          }
          responder(fc)
        }
        const c = m.serverContent
        if (!c) return
        if (c.interrupted) ev.onInterrumpido()
        for (const p of c.modelTurn?.parts ?? []) {
          if (p.inlineData?.data && p.inlineData.mimeType?.startsWith('audio/')) ev.onAudio(p.inlineData.data)
        }
        const t = c.outputTranscription?.text
        if (t) {
          textoTurno += t
          // Filtro de seguridad: nada de medicamentos en lo que se muestra
          if (PROHIBIDO.test(textoTurno)) {
            ev.onInterrumpido()
            ev.onTextoSeguro('No te automediques: ante síntomas, acude al establecimiento de salud.')
          } else ev.onTexto(t)
        }
        if (c.turnComplete) {
          textoTurno = ''
          ev.onFinTurno()
        }
      },
      onerror: (e) => ev.onCerrado((e as ErrorEvent)?.message || 'Se perdió la conexión con Gemini.'),
      onclose: (e) => {
        if (abierta) ev.onCerrado((e as CloseEvent)?.reason || undefined)
        abierta = false
      },
    },
  })
  for (const fc of pendientes.splice(0)) responder(fc)

  sesion.sendRealtimeInput({
    text: `Hola Rikuy. Voy a recorrer mi ${ambiente.toLowerCase()}. Salúdame en una frase y avísame cada criadero que veas.`,
  })

  return {
    demo: false,
    enviarFoto: (data) => abierta && sesion?.sendRealtimeInput({ video: { data, mimeType: 'image/jpeg' } }),
    enviarTexto: (text) => abierta && sesion?.sendRealtimeInput({ text }),
    cerrar: () => {
      abierta = false
      try {
        sesion?.close()
      } catch {
        /* ya cerrada */
      }
    },
  }
}

/** Sesión de demostración: sin IA, con hallazgos de ejemplo y la voz del navegador. */
function sesionDemo(ambiente: string, ev: EventosLive): SesionLive {
  const timers: number[] = []
  const decir = (texto: string) => {
    ev.onTexto(texto)
    try {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(texto)
        u.lang = 'es-PE'
        u.pitch = 1.15
        window.speechSynthesis.speak(u)
      }
    } catch {
      /* sin voz */
    }
    timers.push(window.setTimeout(() => ev.onFinTurno(), 2500))
  }
  const paso = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))

  paso(600, () => ev.onConectado())
  paso(1500, () => decir(`¡Hola! Recorre despacio tu ${ambiente.toLowerCase()} y te aviso lo que vea.`))
  paso(6500, () => {
    ev.onHallazgo({
      id: 'demo-1',
      objeto: 'Balde con agua',
      estado: 'con_agua',
      consejo: 'Vacíalo, escobilla sus paredes y guárdalo boca abajo.',
    })
    decir('Veo un balde con agua. Vacíalo y escobilla sus paredes.')
  })
  paso(12500, () => {
    ev.onHallazgo({
      id: 'demo-2',
      objeto: 'Bidón sin tapa',
      estado: 'destapado',
      consejo: 'Tápalo bien o cúbrelo con una tela amarrada.',
    })
    decir('Ese bidón está destapado. Tápalo bien.')
  })
  paso(18500, () => decir('No veo más criaderos por aquí. Cuando termines, toca Terminar.'))

  return {
    demo: true,
    enviarFoto: () => {},
    enviarTexto: () => {},
    cerrar: () => {
      timers.forEach((t) => window.clearTimeout(t))
      try {
        window.speechSynthesis?.cancel()
      } catch {
        /* sin voz */
      }
    },
  }
}
