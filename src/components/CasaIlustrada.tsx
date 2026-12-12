import type { ComponentType, KeyboardEvent, SVGProps } from 'react'
import { AMBIENTE_POR_ID } from '../data/ambientes'
import type { AmbienteId, EstadoAmbiente } from '../types'

/**
 * Casa en corte, dibujada en SVG. Cada ambiente se pinta según su estado
 * (gris = sin revisar, ámbar = con hallazgos, verde = limpio) y se puede tocar para revisarlo.
 * Los ambientes que la familia no tiene se dibujan apagados y no se pueden tocar.
 */

type Zona = {
  id: AmbienteId
  x: number
  y: number
  w: number
  h: number
  /** Decoración propia del ambiente */
  deco?: 'tanque' | 'auto' | 'plantas' | 'balde'
}

// Coordenadas en un lienzo de 360 × 290
const ZONAS: Zona[] = [
  { id: 'azotea', x: 118, y: 50, w: 174, h: 52, deco: 'tanque' },
  { id: 'bano', x: 118, y: 102, w: 78, h: 80 },
  { id: 'deposito', x: 196, y: 102, w: 96, h: 80 },
  { id: 'cocina', x: 118, y: 182, w: 92, h: 80 },
  { id: 'lavanderia', x: 210, y: 182, w: 82, h: 80 },
  { id: 'cochera', x: 292, y: 200, w: 64, h: 62, deco: 'auto' },
  { id: 'patio', x: 58, y: 206, w: 60, h: 56, deco: 'balde' },
  { id: 'jardin', x: 4, y: 206, w: 54, h: 56, deco: 'plantas' },
]

const ESTADO_TEXTO: Record<EstadoAmbiente, string> = {
  pendiente: 'sin revisar',
  hallazgos: 'con hallazgos',
  limpio: 'limpio',
}

type CasaIlustradaProps = {
  /** Ambientes que tiene la familia */
  ambientes: AmbienteId[]
  estados: Partial<Record<AmbienteId, EstadoAmbiente>>
  pendientes: Partial<Record<AmbienteId, number>>
  onSelect: (id: AmbienteId) => void
  /** Ambiente de la misión de hoy: se resalta con un borde y la etiqueta "HOY" */
  destacado?: AmbienteId
}

export default function CasaIlustrada({ ambientes, estados, pendientes, onSelect, destacado }: CasaIlustradaProps) {
  const zonaMision = destacado && ambientes.includes(destacado) ? ZONAS.find((z) => z.id === destacado) : undefined
  const todosLimpios = ambientes.length > 0 && ambientes.every((id) => estados[id] === 'limpio')

  function onKey(e: KeyboardEvent<SVGGElement>, id: AmbienteId) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(id)
    }
  }

  return (
    <div className={`casa ${todosLimpios ? 'casa--limpia' : ''}`}>
      <svg viewBox="0 0 360 290" className="casa__svg" role="group" aria-label="Tu casa. Toca un ambiente para revisarlo.">
        <defs>
          <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e6f4fb" />
            <stop offset="1" stopColor="#f6fbf2" />
          </linearGradient>
          <pattern id="ladrillo" width="14" height="8" patternUnits="userSpaceOnUse">
            <rect width="14" height="8" fill="#e9dccb" />
            <path d="M0 8h14M7 0v4M0 4h14M0 0v4M14 4v4" stroke="#dccab3" strokeWidth="0.8" fill="none" />
          </pattern>
        </defs>

        {/* Fondo: cielo, sol y nubes */}
        <rect x="0" y="0" width="360" height="290" rx="18" fill="url(#cielo)" />
        <circle cx="40" cy="44" r="16" fill="#ffe27a" />
        <circle cx="40" cy="44" r="23" fill="#ffe27a" opacity="0.35" />
        <g fill="#fff" opacity="0.9">
          <ellipse cx="318" cy="30" rx="22" ry="8" />
          <ellipse cx="302" cy="26" rx="12" ry="9" />
          <ellipse cx="78" cy="96" rx="16" ry="6" />
        </g>

        {/* Suelo y vereda */}
        <rect x="0" y="262" width="360" height="28" rx="0" fill="#c9b79c" />
        <rect x="0" y="262" width="360" height="5" fill="#b5a283" />
        <path d="M0 290h360V280H0z" fill="#b8a688" />

        {/* Muros de la casa (detrás de los ambientes) */}
        <rect x="114" y="98" width="182" height="168" fill="url(#ladrillo)" rx="3" />
        {/* Fierros en la azotea: detalle típico de las casas que se construyen por etapas */}
        {[122, 288].map((x) => (
          <g key={x} stroke="#8a8f94" strokeWidth="2" strokeLinecap="round">
            <path d={`M${x} 50v-16`} />
            <path d={`M${x + (x < 200 ? 5 : -5)} 50v-12`} />
          </g>
        ))}

        {/* Ambientes */}
        {ZONAS.map((z) => {
          const tiene = ambientes.includes(z.id)
          const estado: EstadoAmbiente = estados[z.id] ?? 'pendiente'
          const amb = AMBIENTE_POR_ID[z.id]
          // Los íconos de lucide son SVG: se pueden anidar dentro del dibujo con x, y, width y height
          const Icon = amb.icon as unknown as ComponentType<SVGProps<SVGSVGElement>>
          const n = pendientes[z.id] ?? 0
          const cx = z.x + z.w / 2
          const chico = z.h <= 62
          const icono = chico ? 16 : 22
          const iy = chico ? z.y + 7 : z.y + z.h / 2 - icono / 2 - 7

          if (!tiene) {
            return (
              <g key={z.id} className="casa__zona casa__zona--off" aria-hidden="true">
                <rect className="casa__fondo-off" x={z.x + 1.5} y={z.y + 1.5} width={z.w - 3} height={z.h - 3} rx="6" />
                {z.deco && <Decoracion zona={z} apagada />}
              </g>
            )
          }

          return (
            <g
              key={z.id}
              className={`casa__zona casa__zona--${estado}`}
              role="button"
              tabIndex={0}
              aria-label={`${amb.nombre}: ${ESTADO_TEXTO[estado]}${estado === 'hallazgos' && n ? `, ${n} por corregir` : ''}${z.id === zonaMision?.id ? '. Es tu misión de hoy' : ''}. Tocar para revisar.`}
              onClick={() => onSelect(z.id)}
              onKeyDown={(e) => onKey(e, z.id)}
            >
              <rect className="casa__fondo" x={z.x + 1.5} y={z.y + 1.5} width={z.w - 3} height={z.h - 3} rx="6" />
              {z.deco && <Decoracion zona={z} />}
              <Icon className="casa__icono" x={cx - icono / 2} y={iy} width={icono} height={icono} aria-hidden="true" />
              <text className="casa__nombre" x={cx} y={iy + icono + 12} textAnchor="middle">
                {amb.nombre}
              </text>

              {/* Insignia: ✓ si está limpio, número si tiene hallazgos */}
              {estado !== 'pendiente' && (
                <g transform={`translate(${z.x + z.w - 9}, ${z.y + 9})`}>
                  <g className="casa__badge">
                  <circle r="8" />
                  {estado === 'limpio' ? (
                    <path d="M-3.4 0.2l2.3 2.3 4.4-4.6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  ) : (
                    <text textAnchor="middle" dy="3.3">
                      {n > 9 ? '9+' : n || '!'}
                    </text>
                  )}
                  </g>
                </g>
              )}
            </g>
          )
        })}

        {/* Losas entre pisos */}
        <rect x="114" y="100" width="182" height="4" fill="#9aa39a" />
        <rect x="114" y="180" width="182" height="4" fill="#9aa39a" />
        <rect x="114" y="260" width="182" height="4" fill="#9aa39a" />

        {/* Misión de hoy: borde animado y etiqueta "HOY" */}
        {zonaMision && (
          <g className="casa__mision" aria-hidden="true">
            <rect
              className="casa__mision-borde"
              x={zonaMision.x - 1}
              y={zonaMision.y - 1}
              width={zonaMision.w + 2}
              height={zonaMision.h + 2}
              rx="8"
            />
            <g transform={`translate(${zonaMision.x + 5}, ${zonaMision.y - 6})`}>
              <rect className="casa__mision-pill" width="30" height="13" rx="6.5" />
              <text className="casa__mision-texto" x="15" y="9.6" textAnchor="middle">
                HOY
              </text>
            </g>
          </g>
        )}

        {/* Destellos cuando toda la casa está limpia */}
        {todosLimpios && (
          <g className="casa__brillo" fill="#ffd21f">
            <path d="M100 40l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
            <path d="M310 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
            <path d="M340 150l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" />
          </g>
        )}
      </svg>

      <ul className="casa__leyenda" aria-label="Leyenda">
        <li>
          <span className="casa__punto casa__punto--pendiente" /> Sin revisar
        </li>
        <li>
          <span className="casa__punto casa__punto--hallazgos" /> Con hallazgos
        </li>
        <li>
          <span className="casa__punto casa__punto--limpio" /> Limpio
        </li>
      </ul>
    </div>
  )
}

/** Detalles dibujados que dan vida a cada ambiente. */
function Decoracion({ zona: z, apagada = false }: { zona: Zona; apagada?: boolean }) {
  const op = apagada ? 0.35 : 1
  if (z.deco === 'tanque') {
    // Tanque elevado en la azotea
    const x = z.x + z.w - 44
    return (
      <g opacity={op} className="casa__deco">
        <rect x={x} y={z.y + 14} width="26" height="28" rx="4" fill="#1d5fa8" />
        <rect x={x - 2} y={z.y + 10} width="30" height="7" rx="3" fill="#2b77c2" />
        <rect x={x + 4} y={z.y + 42} width="3" height="8" fill="#8a8f94" />
        <rect x={x + 19} y={z.y + 42} width="3" height="8" fill="#8a8f94" />
      </g>
    )
  }
  if (z.deco === 'auto') {
    const x = z.x + 10
    const y = z.y + z.h - 16
    return (
      <g opacity={op * 0.5} className="casa__deco">
        <rect x={x} y={y} width="44" height="9" rx="4" fill="#7a8a99" />
        <path d={`M${x + 8} ${y}l5-6h18l5 6z`} fill="#93a3b2" />
        <circle cx={x + 10} cy={y + 10} r="3.5" fill="#3d4652" />
        <circle cx={x + 34} cy={y + 10} r="3.5" fill="#3d4652" />
      </g>
    )
  }
  if (z.deco === 'plantas') {
    const b = z.y + z.h - 4
    return (
      <g opacity={op * 0.75} className="casa__deco">
        <path d={`M${z.x + 7} ${b}c0-8 4-12 7-13-1 5-3 9-3 13z`} fill="#5fae3a" />
        <path d={`M${z.x + z.w - 7} ${b}c0-9-4-13-7-14 1 5 3 10 3 14z`} fill="#4c9a2f" />
        <circle cx={z.x + z.w / 2} cy={b - 4} r="3" fill="#ff9fb3" />
        <path d={`M${z.x + z.w / 2} ${b}v-2`} stroke="#4c9a2f" strokeWidth="1.5" />
      </g>
    )
  }
  if (z.deco === 'balde') {
    const x = z.x + z.w - 19
    const y = z.y + z.h - 15
    return (
      <g opacity={op * 0.6} className="casa__deco">
        <path d={`M${x} ${y}h12l-2 11h-8z`} fill="#2b77c2" />
        <rect x={x - 1} y={y - 2} width="14" height="3" rx="1.5" fill="#1d5fa8" />
        <circle cx={z.x + 11} cy={z.y + z.h - 9} r="5" fill="none" stroke="#3d3d3d" strokeWidth="3" />
      </g>
    )
  }
  return null
}
