import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Navegación con historial del navegador, sin librerías.
 *
 * - Cada pantalla nueva agrega una entrada al historial (history.pushState), así el botón o gesto
 *   "atrás" del celular vuelve a la pantalla anterior en vez de salir de la app.
 * - Las pantallas con pasos internos (configuración del hogar, ciclo de inspección) o con ventanas
 *   abiertas registran un "manejador de atrás" con useAtrasInterno: si lo atienden (por ejemplo,
 *   retroceden un paso), la app se queda en la misma pantalla.
 * - El historial sobrevive a una recarga de la página (history.state), así que al recargar
 *   se vuelve a la misma pantalla.
 */

type Manejador = () => boolean
const manejadores: Manejador[] = []

/**
 * Registra qué hacer cuando la persona toca "atrás" mientras esta pantalla está abierta.
 * La función debe devolver true si lo resolvió (ej.: retrocedió un paso) o false para
 * dejar que la app vuelva a la pantalla anterior.
 */
export function useAtrasInterno(manejador: Manejador, activo = true) {
  const ref = useRef(manejador)
  useEffect(() => {
    ref.current = manejador
  })
  useEffect(() => {
    if (!activo) return
    const fn: Manejador = () => ref.current()
    manejadores.push(fn)
    return () => {
      const i = manejadores.lastIndexOf(fn)
      if (i >= 0) manejadores.splice(i, 1)
    }
  }, [activo])
}

type Estado<S> = { rikuy: true; idx: number; screen: S }
const PILA_KEY = 'rikuy:pila'

function leerPila<S>(): S[] {
  try {
    return JSON.parse(sessionStorage.getItem(PILA_KEY) ?? '[]') as S[]
  } catch {
    return []
  }
}
function guardarPila<S>(pila: S[]) {
  try {
    sessionStorage.setItem(PILA_KEY, JSON.stringify(pila))
  } catch {
    /* sin almacenamiento */
  }
}

/**
 * @param inicial    pantalla con la que arranca la app (si no hay historial guardado)
 * @param permitida  corrige pantallas no permitidas (ej.: sin sesión → login)
 */
export function useNavegacion<S extends string>(inicial: () => S, permitida: (s: S) => S) {
  const permitidaRef = useRef(permitida)
  useEffect(() => {
    permitidaRef.current = permitida
  })

  // Al cargar: si el historial ya tenía una pantalla de Rikuy (por ejemplo, tras recargar), la recuperamos
  const [screen, setScreen] = useState<S>(() => {
    const st = (typeof history !== 'undefined' ? history.state : null) as Estado<S> | null
    return st?.rikuy ? permitida(st.screen) : inicial()
  })
  const idxRef = useRef(0)
  const pilaRef = useRef<S[]>([])
  /** true mientras retrocedemos por código (no por el botón del celular) */
  const programaticoRef = useRef(false)

  useEffect(() => {
    const st = history.state as Estado<S> | null
    if (st?.rikuy) {
      idxRef.current = st.idx
      const pila = leerPila<S>()
      pilaRef.current = pila.length > st.idx ? pila.slice(0, st.idx + 1) : [...Array(st.idx).fill(screen), screen]
      pilaRef.current[st.idx] = screen
      history.replaceState({ rikuy: true, idx: st.idx, screen } satisfies Estado<S>, '')
    } else {
      idxRef.current = 0
      pilaRef.current = [screen]
      history.replaceState({ rikuy: true, idx: 0, screen } satisfies Estado<S>, '')
    }
    guardarPila(pilaRef.current)
    // solo al montar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const st = e.state as Estado<S> | null
      const programatico = programaticoRef.current
      programaticoRef.current = false

      // 1) ¿La pantalla actual quiere resolver el "atrás" por su cuenta? (paso anterior, cerrar ventana…)
      if (!programatico) {
        const top = manejadores[manejadores.length - 1]
        if (top && top()) {
          // Lo resolvió: volvemos a poner la entrada que el navegador acaba de quitar
          const actual = pilaRef.current[idxRef.current]
          history.pushState({ rikuy: true, idx: idxRef.current, screen: actual } satisfies Estado<S>, '')
          return
        }
      }

      // 2) Ir a la pantalla de esa entrada del historial
      if (st?.rikuy) {
        idxRef.current = st.idx
        const destino = permitidaRef.current(st.screen)
        if (destino !== st.screen) {
          history.replaceState({ rikuy: true, idx: st.idx, screen: destino } satisfies Estado<S>, '')
        }
        pilaRef.current[st.idx] = destino
        guardarPila(pilaRef.current)
        setScreen(destino)
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  /** Abre una pantalla. Con reemplazar=true no se puede volver a la anterior con "atrás". */
  const ir = useCallback((s: S, opciones?: { reemplazar?: boolean; url?: string }) => {
    const url = opciones?.url
    if (opciones?.reemplazar) {
      pilaRef.current[idxRef.current] = s
      history.replaceState({ rikuy: true, idx: idxRef.current, screen: s } satisfies Estado<S>, '', url)
    } else {
      idxRef.current += 1
      pilaRef.current = [...pilaRef.current.slice(0, idxRef.current), s]
      history.pushState({ rikuy: true, idx: idxRef.current, screen: s } satisfies Estado<S>, '', url)
    }
    guardarPila(pilaRef.current)
    setScreen(s)
    window.scrollTo(0, 0)
  }, [])

  /** Igual que el botón atrás del celular; si no hay a dónde volver, abre la pantalla de respaldo. */
  const atras = useCallback(
    (respaldo: S) => {
      if (idxRef.current > 0) {
        programaticoRef.current = true
        history.back()
      } else {
        ir(respaldo, { reemplazar: true })
      }
    },
    [ir],
  )

  /** Vuelve a la última vez que se estuvo en esa pantalla (ej.: "Ir al inicio"), sin dejar pantallas sueltas. */
  const volverA = useCallback(
    (s: S) => {
      const pila = pilaRef.current
      let j = -1
      for (let i = idxRef.current - 1; i >= 0; i--) {
        if (pila[i] === s) {
          j = i
          break
        }
      }
      if (j >= 0) {
        programaticoRef.current = true
        history.go(j - idxRef.current)
      } else {
        ir(s, { reemplazar: true })
      }
    },
    [ir],
  )

  return { screen, ir, atras, volverA }
}
