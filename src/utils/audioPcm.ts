/**
 * Reproduce el audio que devuelve Gemini Live: PCM de 16 bits, little-endian, 24 kHz, en base64.
 * Encola los trozos para que suenen seguidos.
 */
export class ReproductorPcm {
  private ctx: AudioContext | null = null
  private siguiente = 0
  private fuentes = new Set<AudioBufferSourceNode>()
  private readonly tasa: number
  /** Avisa cuando empieza o termina de sonar (para animar la mascota) */
  onSonando?: (sonando: boolean) => void

  constructor(tasa = 24000) {
    this.tasa = tasa
  }

  /** Se llama desde un toque de la persona (los navegadores bloquean el audio sin gesto) */
  preparar() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new Ctx({ sampleRate: this.tasa })
    }
    void this.ctx.resume()
  }

  reproducir(base64: string) {
    if (!this.ctx) this.preparar()
    const ctx = this.ctx!
    const bin = atob(base64)
    const muestras = Math.floor(bin.length / 2)
    if (!muestras) return
    const buffer = ctx.createBuffer(1, muestras, this.tasa)
    const canal = buffer.getChannelData(0)
    for (let i = 0; i < muestras; i++) {
      let v = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)
      if (v >= 0x8000) v -= 0x10000
      canal[i] = v / 0x8000
    }
    const fuente = ctx.createBufferSource()
    fuente.buffer = buffer
    fuente.connect(ctx.destination)
    const inicio = Math.max(ctx.currentTime + 0.03, this.siguiente)
    fuente.start(inicio)
    this.siguiente = inicio + buffer.duration
    this.fuentes.add(fuente)
    this.onSonando?.(true)
    fuente.onended = () => {
      this.fuentes.delete(fuente)
      if (this.fuentes.size === 0) this.onSonando?.(false)
    }
  }

  /** Corta lo que está sonando (por ejemplo, si el modelo fue interrumpido) */
  callar() {
    for (const f of this.fuentes) {
      try {
        f.stop()
      } catch {
        /* ya terminó */
      }
    }
    this.fuentes.clear()
    this.siguiente = 0
    this.onSonando?.(false)
  }

  cerrar() {
    this.callar()
    void this.ctx?.close().catch(() => {})
    this.ctx = null
  }
}
