/** Colinas y casitas decorativas para la parte inferior. */
export default function HousesBackground({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 120"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* casa izquierda */}
      <g opacity="0.55">
        <path d="M18 70 52 44l34 26Z" fill="#9fd08a" />
        <rect x="26" y="68" width="52" height="40" fill="#cfe9c2" />
        <rect x="36" y="78" width="10" height="12" fill="#9fd08a" />
        <rect x="58" y="78" width="10" height="12" fill="#9fd08a" />
        <path d="M78 84 96 70l18 14Z" fill="#9fd08a" />
        <rect x="82" y="83" width="28" height="25" fill="#d9efcf" />
      </g>
      {/* casa derecha */}
      <g opacity="0.55">
        <path d="M300 64 336 40l36 24Z" fill="#9fd08a" />
        <rect x="308" y="62" width="56" height="46" fill="#cfe9c2" />
        <rect x="318" y="72" width="10" height="12" fill="#9fd08a" />
        <rect x="342" y="72" width="10" height="12" fill="#9fd08a" />
      </g>
      {/* colinas */}
      <path
        d="M0 98c50-22 110-24 160-6s120 16 170-4 60-10 70-6v38H0Z"
        fill="#bfe3a4"
      />
      <path
        d="M0 108c60-14 120-12 190 0s150 8 210-6v18H0Z"
        fill="#8cc63f"
      />
      <circle cx="18" cy="100" r="14" fill="#6fb33a" />
      <circle cx="384" cy="96" r="16" fill="#6fb33a" />
    </svg>
  )
}
