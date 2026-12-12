import Logo from '../components/Logo'
import type { Hogar } from '../types'
import './HomeSetup.css'

/**
 * Pantalla temporal de Inicio, solo para comprobar que el flujo llega aquí.
 * Se reemplazará por el dashboard real.
 */
export default function HomePlaceholder({
  nombre,
  hogar,
  onEditHome,
  onLogout,
}: {
  nombre: string
  hogar: Hogar
  onEditHome: () => void
  onLogout: () => void
}) {
  return (
    <main className="setup">
      <div className="setup__main" style={{ gap: 16, paddingBottom: 32 }}>
        <Logo />
        <div className="setup__card">
          <h1 className="setup__title" style={{ textAlign: 'left' }}>
            Hola{nombre ? `, ${nombre.split(' ')[0]}` : ''} 👋
          </h1>
          <p>Aquí irá el Inicio (dashboard). Datos de tu hogar guardados:</p>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{JSON.stringify(hogar, null, 2)}</pre>
        </div>
        <button type="button" className="btn btn--outline" onClick={onEditHome}>
          Editar mi hogar
        </button>
        <button type="button" className="link" onClick={onLogout}>
          Cerrar sesión
        </button>
      </div>
    </main>
  )
}
