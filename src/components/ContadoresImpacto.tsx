import { Bug, Flame, ShieldCheck } from 'lucide-react'
import Contador from './Contador'
import '../pages/Impact.css'

/** Los tres contadores (se usan aquí y en la tarjeta del inicio). */
export default function Contadores({
  criaderos,
  protegidos,
  total,
  racha,
  compacto = false,
}: {
  criaderos: number
  protegidos: number
  total: number
  racha: number
  compacto?: boolean
}) {
  return (
    <ul className={`impact-stats ${compacto ? 'impact-stats--compacto' : ''}`}>
      <li className="impact-stat impact-stat--bug">
        <span className="impact-stat__icon">
          <Bug aria-hidden="true" />
        </span>
        <strong>
          <Contador valor={criaderos} />
        </strong>
        <span>{criaderos === 1 ? 'criadero eliminado' : 'criaderos eliminados'}</span>
      </li>
      <li className="impact-stat impact-stat--shield">
        <span className="impact-stat__icon">
          <ShieldCheck aria-hidden="true" />
        </span>
        <strong>
          <Contador valor={protegidos} />
          <small>/{total}</small>
        </strong>
        <span>{protegidos === 1 ? 'ambiente protegido' : 'ambientes protegidos'}</span>
      </li>
      <li className="impact-stat impact-stat--fire">
        <span className="impact-stat__icon">
          <Flame aria-hidden="true" />
        </span>
        <strong>
          <Contador valor={racha} />
        </strong>
        <span>{racha === 1 ? 'semana de racha' : 'semanas de racha'}</span>
      </li>
    </ul>
  )
}

