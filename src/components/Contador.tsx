import { useEffect, useRef, useState } from 'react'

/** Número que sube desde 0 hasta su valor (respeta "reducir movimiento"). */
export default function Contador({ valor, duracion = 900 }: { valor: number; duracion?: number }) {
  const reducir =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(reducir ? valor : 0)
  const desde = useRef(0)

  useEffect(() => {
    if (reducir || valor === 0) {
      setN(valor)
      desde.current = valor
      return
    }
    const inicio = performance.now()
    const de = desde.current
    let raf = 0
    const paso = (t: number) => {
      const p = Math.min(1, (t - inicio) / duracion)
      const suave = 1 - Math.pow(1 - p, 3)
      setN(Math.round(de + (valor - de) * suave))
      if (p < 1) raf = requestAnimationFrame(paso)
      else desde.current = valor
    }
    raf = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(raf)
  }, [valor, duracion, reducir])

  // El lector de pantalla lee el valor final, no cada paso de la animación
  return (
    <>
      <span aria-hidden="true">{n}</span>
      <span className="sr-only">{valor}</span>
    </>
  )
}
