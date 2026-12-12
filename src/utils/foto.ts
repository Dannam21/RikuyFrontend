export type FotoPreparada = {
  /** Imagen reducida en JPEG, lista para enviar al modelo */
  blob: Blob
  /** URL local para mostrarla en pantalla */
  url: string
  /** Base64 sin el prefijo "data:...", útil para la API de Gemma/Gemini */
  base64: string
  ancho: number
  alto: number
}

/**
 * Reduce la foto (lado mayor = maxLado) y la pasa a JPEG.
 * Así se sube más rápido con datos móviles y el modelo la procesa mejor.
 */
export async function prepararFoto(file: File, maxLado = 1280, calidad = 0.85): Promise<FotoPreparada> {
  if (!file.type.startsWith('image/')) {
    throw new Error('El archivo no es una imagen.')
  }

  const bitmap = await createImageBitmap(file)
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height))
  const ancho = Math.round(bitmap.width * escala)
  const alto = Math.round(bitmap.height * escala)

  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('No se pudo procesar la imagen.')
  ctx.drawImage(bitmap, 0, 0, ancho, alto)
  bitmap.close()

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen.'))), 'image/jpeg', calidad),
  )
  const dataUrl = canvas.toDataURL('image/jpeg', calidad)

  return {
    blob,
    url: URL.createObjectURL(blob),
    base64: dataUrl.split(',')[1] ?? '',
    ancho,
    alto,
  }
}

/**
 * Saca un fotograma de un video (por defecto, a mitad del clip) y lo devuelve como imagen JPEG.
 * El análisis trabaja con fotos: así un video que la persona ya tenía también sirve.
 */
export async function fotogramaDeVideo(file: File, calidad = 0.9): Promise<File> {
  if (!file.type.startsWith('video/')) throw new Error('El archivo no es un video.')
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = url

  const esperar = (evento: 'loadeddata' | 'seeked') =>
    new Promise<void>((resolve, reject) => {
      const t = window.setTimeout(() => reject(new Error('El video tardó demasiado en cargar.')), 15000)
      video.addEventListener(evento, () => { window.clearTimeout(t); resolve() }, { once: true })
      video.addEventListener('error', () => { window.clearTimeout(t); reject(new Error('No se pudo leer el video.')) }, { once: true })
    })

  try {
    await esperar('loadeddata')
    const duracion = Number.isFinite(video.duration) ? video.duration : 0
    if (duracion > 0.2) {
      const listo = esperar('seeked')
      video.currentTime = Math.min(duracion / 2, Math.max(duracion - 0.1, 0))
      await listo
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx || !canvas.width || !canvas.height) throw new Error('No se pudo procesar el video.')
    ctx.drawImage(video, 0, 0)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar el video.'))), 'image/jpeg', calidad),
    )
    return new File([blob], 'fotograma.jpg', { type: 'image/jpeg' })
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
