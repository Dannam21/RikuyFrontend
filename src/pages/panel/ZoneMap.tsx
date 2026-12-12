import type { NivelPrioridad, ZonaPanel } from '../../services/panel'

const COLOR: Record<NivelPrioridad, string> = { alta: '#d6383d', media: '#c27a00', baja: '#2e9e44' }
const ETIQUETA: Record<NivelPrioridad, string> = { alta: 'Prioridad alta', media: 'Prioridad media', baja: 'Prioridad baja' }

type ZoneMapProps = {
  zonas: ZonaPanel[]
  seleccionada: string | null
  onSelect: (id: string) => void
}

/**
 * Mapa ESQUEMÁTICO del distrito: cada zona es un círculo cuyo tamaño indica los criaderos
 * reportados y cuyo color indica la prioridad. Las posiciones son aproximadas.
 * Con coordenadas reales del backend, se puede cambiar por un mapa geográfico.
 */
export default function ZoneMap({ zonas, seleccionada, onSelect }: ZoneMapProps) {
  const max = Math.max(1, ...zonas.map((z) => z.criaderos))
  const conPosicion = zonas.filter((z) => z.x !== undefined && z.y !== undefined)
  const radio = (c: number) => 4 + Math.sqrt(c / max) * 9

  return (
    <div className="zmap">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Mapa esquemático de zonas con criaderos reportados">
        <defs>
          {(['alta', 'media', 'baja'] as const).map((n) => (
            <radialGradient key={n} id={`halo-${n}`}>
              <stop offset="0%" stopColor={COLOR[n]} stopOpacity={0.45} />
              <stop offset="100%" stopColor={COLOR[n]} stopOpacity={0} />
            </radialGradient>
          ))}
        </defs>

        {/* Fondo: manzanas y calles (decorativo) */}
        <rect x={0} y={0} width={100} height={100} rx={4} fill="#eef3ea" />
        {Array.from({ length: 6 }, (_, i) =>
          Array.from({ length: 6 }, (_, j) => (
            <rect
              key={`${i}-${j}`}
              x={2 + i * 16.3}
              y={2 + j * 16.3}
              width={13.5}
              height={13.5}
              rx={1.5}
              fill="#e2eadc"
            />
          )),
        )}
        <path d="M0 47 C 30 42, 60 56, 100 44" stroke="#cfe0f2" strokeWidth={3} fill="none" />

        {/* Halos de calor */}
        {conPosicion.map((z) => (
          <circle key={`h-${z.id}`} cx={z.x} cy={z.y} r={radio(z.criaderos) * 2.2} fill={`url(#halo-${z.nivel})`} />
        ))}

        {/* Zonas */}
        {conPosicion.map((z, i) => {
          const on = seleccionada === z.id
          const rank = zonas.indexOf(z) + 1
          return (
            <g
              key={z.id}
              className="zmap__zone"
              role="button"
              tabIndex={0}
              aria-label={`${z.nombre}: ${z.criaderos} criaderos, ${ETIQUETA[z.nivel]}`}
              aria-pressed={on}
              onClick={() => onSelect(z.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(z.id)
                }
              }}
            >
              <title>{`${z.nombre}: ${z.criaderos} criaderos (${ETIQUETA[z.nivel].toLowerCase()})`}</title>
              <circle
                cx={z.x}
                cy={z.y}
                r={radio(z.criaderos)}
                fill={COLOR[z.nivel]}
                fillOpacity={on ? 1 : 0.85}
                stroke="#fff"
                strokeWidth={on ? 1.6 : 0.8}
              />
              {on && (
                <circle cx={z.x} cy={z.y} r={radio(z.criaderos) + 2.4} fill="none" stroke="#173b22" strokeWidth={0.8} />
              )}
              <text x={z.x} y={z.y} dy="0.35em" textAnchor="middle" className="zmap__rank" data-i={i}>
                {rank}
              </text>
            </g>
          )
        })}
      </svg>

      <ul className="zmap__legend" aria-label="Leyenda">
        {(['alta', 'media', 'baja'] as const).map((n) => (
          <li key={n}>
            <span style={{ background: COLOR[n] }} aria-hidden="true" /> {ETIQUETA[n]}
          </li>
        ))}
        <li className="zmap__legend-size">Tamaño = criaderos reportados</li>
      </ul>
    </div>
  )
}

export { COLOR as COLOR_PRIORIDAD, ETIQUETA as ETIQUETA_PRIORIDAD }
