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
