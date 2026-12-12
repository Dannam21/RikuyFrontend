import { RefreshCw } from 'lucide-react'
import type { EstadoServidor } from '../hooks/useServidor'
import { CONECTADO } from '../services/firebase'
import './ServerStatus.css'

type Props = { info: EstadoServidor; onRetry: () => void }

/** Indicador pequeño del estado del servidor de Rikuy. */
export default function ServerStatus({ info, onRetry }: Props) {
  const texto =
    info.estado === 'conectado'
      ? `Servidor conectado · v${info.version}`
      : info.estado === 'conectando'
        ? 'Conectando con el servidor…'
        : info.estado === 'sin-config'
          ? 'Servidor no configurado'
          : 'Sin conexión con el servidor'

  return (
    <div className="server-wrap">
    <div className={`server server--${info.estado}`} role="status" aria-live="polite">
      <span className="server__dot" aria-hidden="true" />
      <span className="server__text" title={info.estado === 'sin-conexion' ? info.motivo : undefined}>
        {texto}
      </span>
      {(info.estado === 'sin-conexion' || info.estado === 'sin-config') && (
        <button type="button" className="server__retry" onClick={onRetry}>
          <RefreshCw aria-hidden="true" /> Reintentar
        </button>
      )}
    </div>
    {!CONECTADO && (
      <p className="server__demo">Modo demo: tu cuenta se guarda solo en este dispositivo.</p>
    )}
    </div>
  )
}
