import { Droplet, Moon, Repeat, Wind, Zap } from 'lucide-react'
import type { IconType } from './ambientes'

/**
 * Signos de alarma del dengue según el Minsa.
 * Fuentes:
 *  - gob.pe/institucion/minsa/campañas/8255 (Prevención y control del dengue)
 *  - gob.pe/41804 (¿Qué es el dengue? Síntomas y signos)
 * Revisar contra la norma técnica vigente antes de publicar.
 */
export type SignoAlarma = {
  id: string
  titulo: string
  explicacion: string
  icon: IconType
}

export const SIGNOS_ALARMA: SignoAlarma[] = [
  {
    id: 'abdomen',
    titulo: 'Dolor de barriga fuerte que no se pasa',
    explicacion: 'Dolor abdominal intenso y continuo.',
    icon: Zap,
  },
  {
    id: 'vomitos',
    titulo: 'Vómitos que no paran',
    explicacion: 'Vómitos persistentes: 3 o más en 6 horas.',
    icon: Repeat,
  },
  {
    id: 'sangrado',
    titulo: 'Sangrado o moretones',
    explicacion: 'Sangrado de encías o nariz, o moretones en la piel.',
    icon: Droplet,
  },
  {
    id: 'somnolencia',
    titulo: 'Mucho sueño, decaimiento o irritabilidad',
    explicacion: 'Somnolencia, decaimiento extremo o irritabilidad.',
    icon: Moon,
  },
  {
    id: 'respirar',
    titulo: 'Le cuesta respirar',
    explicacion: 'Dificultad evidente para respirar.',
    icon: Wind,
  },
]

/** Línea 113 Salud del Minsa (gratuita, 24 horas). */
export const LINEA_113 = {
  telefono: '113',
  whatsapp: '51955557000',
  whatsappVisible: '955 557 000',
}
