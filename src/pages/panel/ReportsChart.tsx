import { useEffect, useRef, useState } from 'react'
import type { SemanaPanel } from '../../services/panel'

/** Ancho real del contenedor, para dibujar el SVG sin deformar el texto. */
function useAncho<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setAncho(Math.round(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, ancho] as const
}

/** Escala de valores redondos para el eje Y (0, 10, 20…). */
function ticksY(max: number) {
  const pasos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000]
  const paso = pasos.find((p) => max / p <= 4) ?? Math.ceil(max / 4)
  const tope = Math.max(paso, Math.ceil(max / paso) * paso)
  const ticks: number[] = []
  for (let v = 0; v <= tope; v += paso) ticks.push(v)
  return { ticks, tope }
}

/** Línea de reportes por semana: una sola serie, con tooltip y tabla accesible. */
export default function ReportsChart({ semanas }: { semanas: SemanaPanel[] }) {
  const [ref, ancho] = useAncho<HTMLDivElement>()
  const [activo, setActivo] = useState<number | null>(null)

  const alto = 210
  const m = { top: 16, right: 44, bottom: 30, left: 36 }
  const w = Math.max(0, ancho - m.left - m.right)
  const h = alto - m.top - m.bottom
  const max = Math.max(1, ...semanas.map((s) => s.reportes))
  const { ticks, tope } = ticksY(max)
  const x = (i: number) => (semanas.length <= 1 ? w / 2 : (i / (semanas.length - 1)) * w)
  const y = (v: number) => h - (v / tope) * h

  const puntos = semanas.map((s, i) => `${x(i)},${y(s.reportes)}`).join(' ')
  const area = `0,${h} ${puntos} ${x(semanas.length - 1)},${h}`
  const ultimo = semanas.length - 1

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const i = Math.round((px / Math.max(1, r.width)) * (semanas.length - 1))
    setActivo(Math.max(0, Math.min(semanas.length - 1, i)))
  }

  const verde = '#2e9e44'

  return (
    <div className="chart" ref={ref}>
      {ancho > 0 && semanas.length > 0 && (
        <svg width={ancho} height={alto} role="img" aria-label="Reportes de criaderos por semana">
          <g transform={`translate(${m.left},${m.top})`}>
            {/* Cuadrícula y eje Y */}
            {ticks.map((t) => (
              <g key={t}>
                <line x1={0} x2={w} y1={y(t)} y2={y(t)} stroke="#e7ece5" strokeWidth={1} />
                <text x={-8} y={y(t)} dy="0.32em" textAnchor="end" className="chart__tick">
                  {t}
                </text>
              </g>
            ))}
            {/* Eje X */}
            {semanas.map((s, i) => (
              <text key={s.etiqueta} x={x(i)} y={h + 20} textAnchor="middle" className="chart__tick">
                {s.etiqueta}
              </text>
            ))}

            <polygon points={area} fill={verde} opacity={0.1} />
            <polyline
              points={puntos}
              fill="none"
              stroke={verde}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Línea guía del punto activo */}
            {activo !== null && (
              <line x1={x(activo)} x2={x(activo)} y1={0} y2={h} stroke="#9aa49a" strokeWidth={1} />
            )}

            {semanas.map((s, i) => (
              <circle
                key={s.etiqueta}
                cx={x(i)}
                cy={y(s.reportes)}
                r={activo === i ? 6 : 4.5}
                fill={verde}
                stroke="#fff"
                strokeWidth={2}
              />
            ))}

            {/* Valor solo en el último punto */}
            <text x={x(ultimo) + 10} y={y(semanas[ultimo].reportes)} dy="0.32em" className="chart__end">
              {semanas[ultimo].reportes}
            </text>

            {/* Zona de interacción */}
            <rect
              x={-10}
              y={0}
              width={w + 20}
              height={h}
              fill="transparent"
              onPointerMove={onMove}
              onPointerDown={onMove}
              onPointerLeave={() => setActivo(null)}
            />
          </g>
        </svg>
      )}

      {activo !== null && ancho > 0 && (
        <div
          className="chart__tooltip"
          style={{
            left: Math.min(Math.max(m.left + x(activo), 70), ancho - 70),
            top: m.top + y(semanas[activo].reportes) - 12,
          }}
          role="status"
        >
          <strong>{semanas[activo].reportes}</strong> criaderos reportados
          <span>{semanas[activo].etiqueta}</span>
        </div>
      )}

      {/* Tabla para lectores de pantalla */}
      <table className="sr-only">
        <caption>Reportes de criaderos por semana</caption>
        <thead>
          <tr>
            <th scope="col">Semana</th>
            <th scope="col">Criaderos reportados</th>
          </tr>
        </thead>
        <tbody>
          {semanas.map((s) => (
            <tr key={s.etiqueta}>
              <td>{s.etiqueta}</td>
              <td>{s.reportes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
