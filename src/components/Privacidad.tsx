import { useEffect, useState } from 'react'
import { Camera, Loader2, ScanEye, ShieldCheck } from 'lucide-react'
import {
  decidirConsentimiento,
  listarConsentimientos,
  type Finalidad,
  type ListaConsentimientos,
} from '../services/rikuy'
import { mensajeDeError } from '../utils/errores'

/** Permisos que usa la app hoy */
const PERMISOS: { finalidad: Finalidad; nombre: string; Icon: typeof Camera }[] = [
  { finalidad: 'image_analysis', nombre: 'Análisis de fotos con IA', Icon: Camera },
  { finalidad: 'live_camera_analysis', nombre: 'Escaneo en vivo con la cámara', Icon: ScanEye },
]

/** Permisos de privacidad guardados en el backend (consentimientos por finalidad). */
export default function Privacidad() {
  const [lista, setLista] = useState<ListaConsentimientos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState<Finalidad | null>(null)

  useEffect(() => {
    let vigente = true
    listarConsentimientos()
      .then((l) => vigente && setLista(l))
      .catch((e) => vigente && setError(mensajeDeError(e, 'No pudimos cargar tus permisos.')))
    return () => {
      vigente = false
    }
  }, [])

  const autorizado = (f: Finalidad) => {
    const c = lista?.items.find((x) => x.purpose === f)
    return !!c?.granted && c.notice_version === lista?.current_notice_version
  }

  async function cambiar(f: Finalidad) {
    if (!lista) return
    setGuardando(f)
    setError(null)
    try {
      const c = await decidirConsentimiento(f, !autorizado(f), lista.current_notice_version)
      setLista({ ...lista, items: [...lista.items.filter((x) => x.purpose !== f), c] })
    } catch (e) {
      setError(mensajeDeError(e, 'No pudimos guardar el cambio.'))
    } finally {
      setGuardando(null)
    }
  }

  return (
    <section className="pf-card" aria-labelledby="pf-privacidad">
      <h2 id="pf-privacidad" className="pf-card__title">
        <ShieldCheck aria-hidden="true" /> Privacidad
      </h2>
      {PERMISOS.map(({ finalidad, nombre, Icon }) => (
        <div className="pf-perm" key={finalidad}>
          <Icon aria-hidden="true" className="pf-perm__icon" />
          <div className="pf-perm__body">
            <p className="pf-perm__name">{nombre}</p>
            <p className="pf-perm__state">
              {!lista && !error ? 'Cargando…' : autorizado(finalidad) ? 'Autorizado' : 'No autorizado'}
            </p>
          </div>
          {lista && (
            <button
              type="button"
              className="pf-perm__btn"
              onClick={() => void cambiar(finalidad)}
              disabled={guardando !== null}
              aria-label={`${autorizado(finalidad) ? 'Retirar' : 'Autorizar'}: ${nombre}`}
            >
              {guardando === finalidad ? (
                <Loader2 className="spin" aria-hidden="true" />
              ) : autorizado(finalidad) ? (
                'Retirar'
              ) : (
                'Autorizar'
              )}
            </button>
          )}
        </div>
      ))}
      <p className="pf-perm__note">
        Las imágenes se usan solo para encontrar recipientes que puedan criar zancudos. Rikuy no las guarda en el
        servidor ni graba video.
      </p>
      {error && (
        <p className="pf-perm__error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
