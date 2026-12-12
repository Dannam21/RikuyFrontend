import { useState } from 'react'
import { Camera, ChevronLeft, CloudRain, ImageOff, Trash2 } from 'lucide-react'
import ComparadorFotos from '../components/ComparadorFotos'
import ConfirmDialog from '../components/ConfirmDialog'
import Contadores from '../components/ContadoresImpacto'
import { MASCOTA } from '../data/mascotas'
import { MAX_CORRECCIONES, borrarFotos, leerImpacto, type Correccion } from '../utils/impacto'
import type { Hogar, Progreso } from '../types'
import './HomeSetup.css'
import './Dashboard.css'
import './Impact.css'

type ImpactProps = {
  hogar: Hogar
  progreso: Progreso
  onBack: () => void
  onInspect: () => void
}

export default function Impact({ hogar, progreso, onBack, onInspect }: ImpactProps) {
  const [impacto, setImpacto] = useState(leerImpacto)
  const [confirmar, setConfirmar] = useState(false)

  const total = hogar.ambientes.length
  const protegidos = hogar.ambientes.filter((id) => progreso.estados[id] === 'limpio').length
  const fotos = impacto.correcciones

  return (
    <main className="dash impact">
      <div className="insp__wrap impact__wrap">
        <header className="setup__header">
          <button type="button" className="back-btn back-btn--inline" onClick={onBack} aria-label="Volver al inicio">
            <ChevronLeft aria-hidden="true" />
          </button>
          <h1 className="setup__title">Tu impacto</h1>
          <span className="setup__header-spacer" />
        </header>

        <div className="impact__content">
          <section className="impact-hero" aria-label="Resumen de tu impacto">
            <div className="impact-hero__top">
              <p className="impact-hero__lead">
                {impacto.criaderos > 0
                  ? 'Esto es lo que tu familia ya logró.'
                  : 'Aquí verás lo que tu familia va logrando.'}
              </p>
              <img className="impact-hero__mascot" src={MASCOTA.megafono} alt="" aria-hidden="true" />
            </div>
            <Contadores criaderos={impacto.criaderos} protegidos={protegidos} total={total} racha={progreso.racha} />
          </section>

          <section className="impact-gal" aria-labelledby="gal-title">
            <div className="dash__section-head">
              <h2 id="gal-title">Antes y después</h2>
              {fotos.length > 0 && <span className="impact-gal__count">{fotos.length}</span>}
            </div>

            {fotos.length === 0 ? (
              <div className="impact-empty">
                <img src={MASCOTA.lupa} alt="" aria-hidden="true" />
                <p>
                  Cuando corrijas un criadero y lo verifiques con una foto, aquí aparecerá el <b>antes</b> y el{' '}
                  <b>después</b>.
                </p>
                <button type="button" className="btn btn--primary" onClick={onInspect}>
                  <Camera aria-hidden="true" /> Revisar mi casa
                </button>
              </div>
            ) : (
              <>
                <p className="impact-gal__hint">Desliza sobre la foto para comparar.</p>
                <ul className="impact-gal__list">
                  {fotos.map((c) => (
                    <TarjetaCorreccion key={c.id} c={c} />
                  ))}
                </ul>
                <p className="impact-gal__note">
                  Las fotos se guardan solo en este celular. Se conservan las últimas {MAX_CORRECCIONES}.
                </p>
                <button type="button" className="impact-gal__delete" onClick={() => setConfirmar(true)}>
                  <Trash2 aria-hidden="true" /> Borrar fotos de la galería
                </button>
              </>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmar}
        titulo="¿Borrar las fotos?"
        confirmar="Borrar fotos"
        peligro
        onCancel={() => setConfirmar(false)}
        onConfirm={() => {
          setImpacto(borrarFotos())
          setConfirmar(false)
        }}
      >
        Se borrarán las fotos de antes y después de este celular. Tus contadores se mantienen.
      </ConfirmDialog>
    </main>
  )
}

function TarjetaCorreccion({ c }: { c: Correccion }) {
  const fecha = new Date(c.fecha).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })
  return (
    <li className="impact-card">
      {c.antes && c.despues ? (
        <ComparadorFotos antes={c.antes} despues={c.despues} lugar={c.lugar} inicial={55} />
      ) : c.antes || c.despues ? (
        <img className="impact-card__solo" src={c.despues ?? c.antes} alt={`Foto de ${c.lugar}`} />
      ) : (
        <div className="impact-card__sinfoto">
          <ImageOff aria-hidden="true" /> Foto no disponible
        </div>
      )}
      <div className="impact-card__body">
        <div className="impact-card__top">
          <h3>{c.lugar}</h3>
          {c.modo === 'inundacion' && (
            <span className="impact-card__tag">
              <CloudRain aria-hidden="true" /> Después de lluvias
            </span>
          )}
        </div>
        <p className="impact-card__meta">
          <b>
            {c.criaderos} {c.criaderos === 1 ? 'criadero eliminado' : 'criaderos eliminados'}
          </b>{' '}
          · {fecha}
        </p>
        {c.objetos.length > 0 && (
          <ul className="impact-card__objetos" aria-label="Objetos corregidos">
            {c.objetos.map((o, i) => (
              <li key={`${o}-${i}`}>{o}</li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}
