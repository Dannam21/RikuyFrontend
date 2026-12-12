import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/api'
import { CONECTADO, usuarioActual } from '../services/firebase'
import {
  FINALIDAD_POR_MODO,
  cancelarInspeccion,
  completarInspeccion,
  crearInspeccion,
  decidirConsentimiento,
  iniciarInspeccion,
  listarConsentimientos,
  type ModoInspeccionApi,
  type ResultadoInspeccionApi,
} from '../services/rikuy'
import { esperarSincronizacion, leerRemoto } from '../utils/servidor'
import type { AmbienteId } from '../types'

export type ResultadoPreparar =
  /** Inspección registrada en el servidor (o modo demo): se puede analizar */
  | { tipo: 'ok' }
  /** La persona no autorizó el análisis de fotos */
  | { tipo: 'rechazado' }
  /** No se pudo registrar en el servidor; la app sigue en el dispositivo */
  | { tipo: 'sin-servidor'; mensaje: string }

/**
 * Registra la inspección en el backend v0.3.0:
 *  1. Comprueba el consentimiento "image_analysis" (si falta, pide autorización con un aviso).
 *  2. POST /api/inspections (mode "images", con el ambiente) y luego /start.
 *  3. Si la persona sale sin terminar, POST /cancel.
 *
 * Con la inspección abierta, el análisis y la verificación de fotos los hace Gemini en el backend.
 */
export function useInspeccionServidor(modo: ModoInspeccionApi = 'images') {
  const activo = CONECTADO && !!usuarioActual()
  const idRef = useRef<string | null>(null)
  const terminadaRef = useRef(false)
  /** Pedido de autorización abierto: versión del aviso y cómo responder */
  const [pedido, setPedido] = useState<{ version: string; responder: (si: boolean) => void } | null>(null)

  const preparar = useCallback(
    async (ambiente: AmbienteId | null): Promise<ResultadoPreparar> => {
      if (!activo || idRef.current) return { tipo: 'ok' }
      // La casa puede estar subiéndose en este momento (App la sincroniza al abrir): se espera a esa subida
      await esperarSincronizacion()
      const remoto = leerRemoto()
      if (!remoto?.homeId) {
        return { tipo: 'sin-servidor', mensaje: 'Tu casa todavía no está guardada en el servidor.' }
      }
      try {
        const lista = await listarConsentimientos()
        const finalidad = FINALIDAD_POR_MODO[modo]
        const c = lista.items.find((x) => x.purpose === finalidad)
        if (!(c?.granted && c.notice_version === lista.current_notice_version)) {
          const acepta = await new Promise<boolean>((responder) =>
            setPedido({ version: lista.current_notice_version, responder }),
          )
          setPedido(null)
          if (!acepta) return { tipo: 'rechazado' }
          await decidirConsentimiento(finalidad, true, lista.current_notice_version)
        }
        const roomId = ambiente ? (remoto.rooms[ambiente] ?? null) : null
        const ins = await crearInspeccion(remoto.homeId, roomId, modo)
        idRef.current = ins.id
        terminadaRef.current = false
        await iniciarInspeccion(ins.id)
        return { tipo: 'ok' }
      } catch (e) {
        if (e instanceof ApiError && e.codigo === 'consent_required') return { tipo: 'rechazado' }
        return {
          tipo: 'sin-servidor',
          mensaje: e instanceof Error ? e.message : 'No pudimos conectarnos con el servidor.',
        }
      }
    },
    [activo, modo],
  )

  /** Id de la inspección registrada en el servidor (para pedir la sesión en vivo) */
  const idActual = useCallback(() => idRef.current, [])

  /** El ciclo llegó al final (o quedó pendiente a propósito): se marca completada y ya no se cancela al salir */
  const terminar = useCallback((resultado?: ResultadoInspeccionApi) => {
    if (terminadaRef.current) return
    terminadaRef.current = true
    const id = idRef.current
    if (id) void completarInspeccion(id, resultado).catch(() => {})
  }, [])

  /** Cancela la inspección abierta (al cambiar de ambiente o salir sin terminar) */
  const cancelar = useCallback((alCerrar = false) => {
    const id = idRef.current
    idRef.current = null
    if (id && !terminadaRef.current) void cancelarInspeccion(id, alCerrar).catch(() => {})
  }, [])

  /** Empieza un registro nuevo para otro ambiente */
  const reiniciar = useCallback(() => {
    cancelar()
    terminadaRef.current = false
  }, [cancelar])

  // Al salir de la pantalla sin terminar: cancelar
  useEffect(() => () => cancelar(true), [cancelar])

  return { activo, preparar, terminar, reiniciar, pedido, idActual }
}
