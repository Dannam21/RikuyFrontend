import { useState } from 'react'
import {
  Baby,
  CalendarClock,
  ChevronLeft,
  Flame,
  HeartHandshake,
  House,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import Privacidad from '../components/Privacidad'
import { AMBIENTE_POR_ID } from '../data/ambientes'
import { MASCOTA } from '../data/mascotas'
import { textoFrecuencia } from '../utils/recordatorios'
import type { Hogar, NivelRiesgo, Progreso } from '../types'
import './HomeSetup.css'
import './Dashboard.css'
import './FeverHelp.css'
import './Profile.css'

export type Usuario = { nombre: string; email: string }

const RIESGO_LABEL: Record<NivelRiesgo, string> = { alto: 'Alto', medio: 'Medio', bajo: 'Bajo' }

type ProfileProps = {
  usuario: Usuario
  hogar: Hogar
  progreso: Progreso
  onBack: () => void
  onEditHome: () => void
  onResetProgress: () => void
  onDeleteData: () => void
  onLogout: () => void
  /** Cuenta real (Firebase + backend): muestra los permisos de privacidad */
  conectado?: boolean
}

type Dialogo = 'reiniciar' | 'borrar' | null

export default function Profile({
  usuario,
  hogar,
  progreso,
  onBack,
  onEditHome,
  onResetProgress,
  onDeleteData,
  onLogout,
  conectado = false,
}: ProfileProps) {
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  const nombre = usuario.nombre.trim() || 'Sin nombre'
  const iniciales =
    nombre
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || '?'

  const total = hogar.ambientes.length
  const limpios = hogar.ambientes.filter((id) => progreso.estados[id] === 'limpio').length
  const porCorregir = hogar.ambientes.filter((id) => progreso.estados[id] === 'hallazgos').length
  const ultima = progreso.ultimaRevision
    ? new Date(progreso.ultimaRevision).toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })
    : 'Todavía no'
  const sinAvance = !progreso.ultimaRevision && limpios === 0 && porCorregir === 0

  return (
    <main className="dash profile">
      <div className="insp__wrap">
        <header className="setup__header">
          <button type="button" className="back-btn back-btn--inline" onClick={onBack} aria-label="Volver al inicio">
            <ChevronLeft aria-hidden="true" />
          </button>
          <h1 className="setup__title">Mi perfil</h1>
          <span className="setup__header-spacer" />
        </header>

        <div className="profile__content">
          {/* Usuario */}
          <section className="pf-user">
            <span className="pf-user__avatar" aria-hidden="true">
              {iniciales}
            </span>
            <div className="pf-user__body">
              <p className="pf-user__name">{nombre}</p>
              {usuario.email && (
                <p className="pf-user__mail">
                  <Mail aria-hidden="true" /> {usuario.email}
                </p>
              )}
            </div>
            <img className="pf-user__mascot" src={MASCOTA.ok} alt="" aria-hidden="true" />
          </section>

          {aviso && (
            <p className="pf-toast" role="status">
              {aviso}
            </p>
          )}

          {/* Hogar */}
          <section className="pf-card" aria-labelledby="pf-hogar">
            <div className="pf-card__head">
              <h2 id="pf-hogar" className="pf-card__title">
                Mi hogar
              </h2>
              <button type="button" className="link pf-card__edit" onClick={onEditHome}>
                <Pencil aria-hidden="true" /> Editar
              </button>
            </div>

            <dl className="pf-list">
              <div>
                <dt>
                  <MapPin aria-hidden="true" /> Distrito
                </dt>
                <dd>
                  {hogar.distrito.nombre}, {hogar.distrito.departamento}
                  <span className={`pf-risk pf-risk--${hogar.distrito.riesgo}`}>
                    Riesgo {RIESGO_LABEL[hogar.distrito.riesgo].toLowerCase()}
                  </span>
                </dd>
              </div>
              <div>
                <dt>
                  <Users aria-hidden="true" /> Personas
                </dt>
                <dd>
                  {hogar.personas} {hogar.personas === 1 ? 'persona' : 'personas'}
                </dd>
              </div>
              <div>
                <dt>
                  <Baby aria-hidden="true" /> Niños en casa
                </dt>
                <dd>{hogar.hayNinos ? 'Sí' : 'No'}</dd>
              </div>
              <div>
                <dt>
                  <HeartHandshake aria-hidden="true" /> Adultos mayores
                </dt>
                <dd>{hogar.hayAdultosMayores ? 'Sí' : 'No'}</dd>
              </div>
              <div className="pf-list__full">
                <dt>
                  <House aria-hidden="true" /> Ambientes ({total})
                </dt>
                <dd className="pf-chips">
                  {hogar.ambientes.map((id) => (
                    <span key={id} className="pf-chip">
                      {AMBIENTE_POR_ID[id].nombre}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
          </section>

          {/* Avance */}
          <section className="pf-card" aria-labelledby="pf-avance">
            <h2 id="pf-avance" className="pf-card__title">
              Mi avance
            </h2>
            <div className="pf-stats">
              <div className="pf-stat">
                <House aria-hidden="true" />
                <strong>
                  {limpios} de {total}
                </strong>
                <span>ambientes limpios</span>
              </div>
              <div className="pf-stat pf-stat--fire">
                <Flame aria-hidden="true" />
                <strong>
                  {progreso.racha} {progreso.racha === 1 ? 'semana' : 'semanas'}
                </strong>
                <span>de racha</span>
              </div>
            </div>
            <ul className="pf-facts">
              <li>
                <CalendarClock aria-hidden="true" /> Última revisión: <b>{ultima}</b>
              </li>
              {porCorregir > 0 && (
                <li>
                  <House aria-hidden="true" /> Ambientes por corregir: <b>{porCorregir}</b>
                </li>
              )}
              <li>
                <CalendarClock aria-hidden="true" /> Recordatorios: <b>{textoFrecuencia(hogar.distrito.riesgo)}</b>
              </li>
            </ul>
            <button
              type="button"
              className="btn btn--outline pf-reset"
              onClick={() => setDialogo('reiniciar')}
              disabled={sinAvance}
            >
              <RotateCcw aria-hidden="true" /> Reiniciar mi avance
            </button>
          </section>

          {conectado && <Privacidad />}

          {/* Cuenta */}
          <section className="pf-card pf-account" aria-labelledby="pf-cuenta">
            <h2 id="pf-cuenta" className="pf-card__title">
              Cuenta
            </h2>
            <button type="button" className="pf-row" onClick={onLogout}>
              <LogOut aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
            <button type="button" className="pf-row pf-row--danger" onClick={() => setDialogo('borrar')}>
              <Trash2 aria-hidden="true" />
              <span>
                {conectado ? 'Borrar mi casa y mis datos' : 'Borrar mis datos de este dispositivo'}
                <small>
                  {conectado
                    ? 'Archiva tu casa en el servidor y borra lo guardado en este navegador'
                    : 'Hogar, avance y visitas guardadas en este navegador'}
                </small>
              </span>
            </button>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={dialogo === 'reiniciar'}
        titulo="¿Reiniciar tu avance?"
        confirmar="Sí, reiniciar"
        peligro
        onCancel={() => setDialogo(null)}
        onConfirm={() => {
          onResetProgress()
          setDialogo(null)
          setAviso('Listo: tu avance volvió a cero. Los datos de tu hogar se mantienen.')
        }}
      >
        <p>
          Todos los ambientes volverán a "Sin revisar" y la racha empezará de cero. Los datos de tu hogar no se
          borran.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialogo === 'borrar'}
        titulo={conectado ? '¿Borrar tu casa y tus datos?' : '¿Borrar tus datos de este dispositivo?'}
        confirmar="Sí, borrar"
        peligro
        onCancel={() => setDialogo(null)}
        onConfirm={() => {
          setDialogo(null)
          onDeleteData()
        }}
      >
        <p>
          Se borrarán tu hogar, tu avance, tus fotos de antes y después y tus visitas guardadas en este navegador.
          {conectado && ' Tu casa también se archivará en el servidor; tu cuenta sigue activa.'} Tendrás que configurar
          tu hogar otra vez. No se puede deshacer.
        </p>
      </ConfirmDialog>
    </main>
  )
}
