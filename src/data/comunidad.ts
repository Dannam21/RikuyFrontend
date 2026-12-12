/**
 * Contenido de EJEMPLO para la sección "Comunidad Rikuy".
 * Todavía no hay rutas en el backend para publicaciones, avisos ni agregados de la comunidad:
 * la pantalla lo marca siempre como "Datos de ejemplo". Los autores son ficticios (solo iniciales).
 */

export type IlustracionConsejo = 'macetas' | 'balde' | 'llantas' | 'canaleta'

export type Consejo = {
  id: string
  titulo: string
  subtitulo: string
  autor: string
  hace: string
  meGusta: number
  comentarios: number
  ilustracion: IlustracionConsejo
}

export const CONSEJOS_EJEMPLO: Consejo[] = [
  {
    id: 'c1',
    titulo: 'Recuerda vaciar los platos de las macetas',
    subtitulo: '¡Evita criaderos del zancudo!',
    autor: 'Vecina R. M.',
    hace: 'hace 2 h',
    meGusta: 24,
    comentarios: 5,
    ilustracion: 'macetas',
  },
  {
    id: 'c2',
    titulo: 'Escobilla los baldes y cilindros cada semana',
    subtitulo: 'Los huevos se pegan en las paredes',
    autor: 'Vecino J. Q.',
    hace: 'hace 5 h',
    meGusta: 18,
    comentarios: 3,
    ilustracion: 'balde',
  },
  {
    id: 'c3',
    titulo: 'Guarda las llantas bajo techo o perfóralas',
    subtitulo: 'Así no juntan agua de lluvia',
    autor: 'Vecina L. P.',
    hace: 'ayer',
    meGusta: 11,
    comentarios: 2,
    ilustracion: 'llantas',
  },
  {
    id: 'c4',
    titulo: 'Limpia las canaletas del techo',
    subtitulo: 'Las hojas tapan el agua y crían zancudos',
    autor: 'Vecino A. T.',
    hace: 'hace 2 días',
    meGusta: 9,
    comentarios: 1,
    ilustracion: 'canaleta',
  },
]

export type Publicacion = {
  id: string
  autor: string
  hace: string
  texto: string
  meGusta: number
  comentarios: number
  ilustracion?: IlustracionConsejo
  /** Escrita en este dispositivo */
  propia?: boolean
}

export const PUBLICACIONES_EJEMPLO: Publicacion[] = [
  {
    id: 'p1',
    autor: 'Vecina C. R.',
    hace: 'hace 1 h',
    texto: 'Hoy revisamos con mis hijos el patio y volteamos tres baldes. ¡Nos tomó 10 minutos!',
    meGusta: 32,
    comentarios: 6,
    ilustracion: 'balde',
  },
  {
    id: 'p2',
    autor: 'Vecino M. S.',
    hace: 'hace 3 h',
    texto: '¿Alguien sabe cada cuánto hay que lavar el tanque de agua? En mi casa lo tapamos siempre.',
    meGusta: 8,
    comentarios: 4,
  },
  {
    id: 'p3',
    autor: 'Vecina G. H.',
    hace: 'ayer',
    texto: 'Dicen que un remedio casero cura el dengue, ¿es verdad?',
    meGusta: 2,
    comentarios: 9,
  },
]

export type TipoAviso = 'recojo' | 'fumigacion' | 'brigada' | 'otro'

export type Aviso = {
  id: string
  tipo: TipoAviso
  titulo: string
  /** Fecha ISO (día) o texto como "sábado" en los ejemplos */
  fecha: string
  lugar: string
  texto: string
  /** Publicado desde el panel en este dispositivo (demo) */
  demo?: boolean
}

export const TITULO_AVISO: Record<TipoAviso, string> = {
  recojo: 'Campaña de recojo de inservibles',
  fumigacion: 'Fumigación en tu zona',
  brigada: 'Visita de brigadistas de salud',
  otro: 'Aviso de la municipalidad',
}

/** Próximo día de la semana (0 = domingo) a partir de hoy, en formato ISO. */
function proximo(dia: number, hoy = new Date()) {
  const d = new Date(hoy)
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() + ((dia - d.getDay() + 7) % 7 || 7))
  return d.toISOString().slice(0, 10)
}

export function avisosEjemplo(): Aviso[] {
  return [
    {
      id: 'a1',
      tipo: 'recojo',
      titulo: TITULO_AVISO.recojo,
      fecha: proximo(6),
      lugar: 'Tu sector',
      texto: 'Saca llantas, botellas y cachivaches a la puerta desde las 7 a. m.',
    },
    {
      id: 'a2',
      tipo: 'fumigacion',
      titulo: TITULO_AVISO.fumigacion,
      fecha: proximo(2),
      lugar: 'Tu zona',
      texto: 'Deja entrar a la brigada y tapa los alimentos y el agua de consumo.',
    },
    {
      id: 'a3',
      tipo: 'brigada',
      titulo: TITULO_AVISO.brigada,
      fecha: proximo(4),
      lugar: 'Esta semana, casa por casa',
      texto: 'Revisarán recipientes con agua y te enseñarán a eliminar criaderos.',
    },
  ]
}

/** Cifras de la comunidad: NO existen todavía en el backend. Siempre con la etiqueta "Datos de ejemplo". */
export const NUMEROS_EJEMPLO = {
  miembros: 1250,
  consejos: 340,
  hogaresSeguros: 410,
}

export type RetoId = 'semana' | 'tres-semanas' | 'azotea'

export const RETOS: { id: RetoId; titulo: string; texto: string }[] = [
  { id: 'semana', titulo: 'Reto de la semana', texto: 'Revisa tu hogar y comparte tu progreso' },
  { id: 'tres-semanas', titulo: '3 semanas sin criaderos', texto: 'Mantén tu casa revisada tres semanas seguidas' },
  { id: 'azotea', titulo: 'Revisa la azotea después de la lluvia', texto: 'Tanques, cilindros y fierros juntan agua' },
]
