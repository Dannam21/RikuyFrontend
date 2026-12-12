type LogoProps = {
  className?: string
}

/** Logo de Rikuy: casa con hoja + nombre + subtítulo. */
export default function Logo({ className }: LogoProps) {
  return (
    <div className={`logo ${className ?? ''}`}>
      <svg
        className="logo__icon"
        viewBox="0 0 64 64"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M6 30 32 8l26 22"
          fill="none"
          stroke="#1f6f30"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 27v29h36V27"
          fill="none"
          stroke="#1f6f30"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path
          d="M21 47c0-12 9-20 22-21-1 13-9 22-21 22"
          fill="#8cc63f"
        />
        <path
          d="M23 46c5-6 10-10 16-14"
          fill="none"
          stroke="#2e9e44"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <div className="logo__text">
        <span className="logo__name">Rikuy</span>
        <span className="logo__tagline">Prevención del dengue en casa</span>
      </div>
    </div>
  )
}
