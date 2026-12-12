/** Mensaje para mostrar: el del error si ya es amigable (Firebase o backend), si no, el de respaldo. */
export function mensajeDeError(e: unknown, respaldo: string): string {
  if (e instanceof Error && (e.name === 'ErrorAmigable' || e.name === 'ApiError') && e.message) return e.message
  return respaldo
}
