/** Escudo con zancudo tachado (decorativo). */
export default function ShieldBadge({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 80 90"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="escudo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a6d85a" />
          <stop offset="1" stopColor="#2e9e44" />
        </linearGradient>
      </defs>
      <path
        d="M40 4 72 15v26c0 22-14 37-32 45C22 78 8 63 8 41V15Z"
        fill="url(#escudo)"
        stroke="#fff"
        strokeWidth="4"
      />
      <circle cx="40" cy="44" r="20" fill="#fff" />
      {/* zancudo */}
      <g stroke="#2e9e44" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M33 37l-6-5M47 37l6-5M33 46l-7 3M47 46l7 3M35 52l-4 6M45 52l4 6" />
      </g>
      <ellipse cx="40" cy="45" rx="5" ry="9" fill="#2e9e44" />
      <circle cx="40" cy="34" r="4" fill="#2e9e44" />
      {/* tachado */}
      <path
        d="M27 58 53 30"
        stroke="#ffd21f"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
    </svg>
  )
}
