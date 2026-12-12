import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/api'
import { salud } from '../services/rikuy'

export type EstadoServidor =
  | { estado: 'conectando' }
  | { estado: 'conectado'; version: string }
  | { estado: 'sin-conexion'; motivo: string }
  | { estado: 'sin-config' }

async function revisar(signal: AbortSignal): Promise<EstadoServidor> {
  try {
    const s = await salud(signal)
    if (s?.status !== 'ok' || s.service !== 'rikuy-backend') {
      return { estado: 'sin-conexion', motivo: 'El servidor respondió algo que no esperábamos.' }
    }
    return { estado: 'conectado', version: s.version }
  } catch (e) {
    if (e instanceof ApiError && e.codigo === 'sin_servidor') return { estado: 'sin-config' }
    return { estado: 'sin-conexion', motivo: e instanceof Error ? e.message : 'Error desconocido' }
  }
}

/** Comprueba si el backend responde (GET /health). Vuelve a comprobar al recuperar internet. */
export function useServidor() {
  const [info, setInfo] = useState<EstadoServidor>({ estado: 'conectando' })
  const ctrlRef = useRef<AbortController | null>(null)

  const lanzar = useCallback(() => {
    ctrlRef.current?.abort()
    const ctrl = new AbortController()
    ctrlRef.current = ctrl
    void revisar(ctrl.signal).then((r) => {
      if (!ctrl.signal.aborted) setInfo(r)
    })
  }, [])

  useEffect(() => {
    lanzar()
    const alVolver = () => {
      if (document.visibilityState === 'visible') lanzar()
    }
    window.addEventListener('online', lanzar)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      ctrlRef.current?.abort()
      window.removeEventListener('online', lanzar)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [lanzar])

  const reintentar = useCallback(() => {
    setInfo({ estado: 'conectando' })
    lanzar()
  }, [lanzar])

  return { info, reintentar }
}
