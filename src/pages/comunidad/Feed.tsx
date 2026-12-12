import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Clock3, Heart, Loader2, MessageCircle, ShieldAlert, Trash2, XCircle } from 'lucide-react'
import {
  borrarComentario,
  borrarPost,
  comentar,
  crearPost,
  darLike,
  errorAlPublicar,
  haceCuanto,
  iniciales,
  listarComentarios,
  listarPosts,
  type ComentarioApi,
  type EstadoPub,
  type PostApi,
} from '../../services/comunidad'

export const NOTA_SALUD = 'Rikuy no valida tratamientos ni remedios. Ante fiebre, acude al establecimiento de salud.'

type FeedProps = {
  kind: 'tip' | 'post'
  ubigeo: string | null
  verTodo: boolean
  /** Ejemplos etiquetados que se muestran si todavía no hay nada real */
  ejemplos: ReactNode
  /** Si el servidor falla, se muestra esto (versión demo en el dispositivo) */
  respaldo: ReactNode
}

/** Consejos o publicaciones reales de la comunidad (moderados por Gemma y las autoridades). */
export default function Feed({ kind, ubigeo, verTodo, ejemplos, respaldo }: FeedProps) {
  const [posts, setPosts] = useState<PostApi[] | null>(null)
  const [fallo, setFallo] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)

  useEffect(() => {
    let vivo = true
    listarPosts(kind, ubigeo)
      .then((r) => {
        if (vivo) setPosts(r.items)
      })
      .catch(() => {
        if (vivo) setFallo(true)
      })
    return () => {
      vivo = false
    }
  }, [kind, ubigeo])

  async function publicar(e: FormEvent) {
    e.preventDefault()
    if (texto.trim().length < 3 || enviando) return
    setEnviando(true)
    setError(null)
    setAviso(null)
    try {
      const p = await crearPost({ kind, title: kind === 'tip' ? titulo.trim() || undefined : undefined, text: texto.trim(), ubigeo })
      setPosts((lista) => [p, ...(lista ?? [])])
      setTitulo('')
      setTexto('')
      setAviso(
        p.status === 'published'
          ? '¡Publicado! Gemma revisó que sirve a la comunidad.'
          : 'Quedó en revisión: lo verán los vecinos cuando las autoridades lo aprueben.',
      )
    } catch (err) {
      setError(errorAlPublicar(err))
    } finally {
      setEnviando(false)
    }
  }

  async function like(p: PostApi) {
    try {
      const r = await darLike(p.id)
      setPosts((lista) => lista?.map((x) => (x.id === p.id ? { ...x, likes: r.likes, liked_by_me: r.liked } : x)) ?? null)
    } catch {
      /* sin conexión: no cambia */
    }
  }

  async function borrar(p: PostApi) {
    try {
      await borrarPost(p.id)
      setPosts((lista) => lista?.filter((x) => x.id !== p.id) ?? null)
    } catch {
      setError('No pudimos borrarla. Inténtalo otra vez.')
    }
  }

  if (fallo) return <>{respaldo}</>

  const visibles = posts ? (verTodo ? posts : posts.slice(0, kind === 'tip' ? 2 : 3)) : []

  return (
    <>
      <form className="com__nueva" onSubmit={publicar}>
        {kind === 'tip' && (
          <>
            <label htmlFor={`titulo-${kind}`} className="sr-only">
              Título del consejo
            </label>
            <input
              id={`titulo-${kind}`}
              className="com__nueva-titulo"
              value={titulo}
              maxLength={80}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Título del consejo (opcional)"
            />
          </>
        )}
        <label htmlFor={`texto-${kind}`} className="sr-only">
          {kind === 'tip' ? 'Escribe un consejo' : 'Escribe una publicación'}
        </label>
        <textarea
          id={`texto-${kind}`}
          rows={2}
          maxLength={500}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={
            kind === 'tip' ? 'Comparte un consejo para eliminar criaderos' : 'Cuéntanos cómo te fue revisando tu casa'
          }
        />
        <div className="com__nueva-fila">
          <span className="com__nueva-nota">Gemma revisa que sirva a la comunidad antes de publicarlo</span>
          <button type="submit" className="com__btn-verde" disabled={texto.trim().length < 3 || enviando}>
            {enviando ? <Loader2 className="spin" aria-hidden="true" /> : null} {enviando ? 'Revisando…' : 'Publicar'}
          </button>
        </div>
        {error && (
          <p className="com__form-error" role="alert">
            {error}
          </p>
        )}
        {aviso && (
          <p className="com__form-ok" role="status">
            {aviso}
          </p>
        )}
      </form>

      {posts === null ? (
        <p className="com__cargando" role="status">
          <Loader2 className="spin" aria-hidden="true" /> Cargando…
        </p>
      ) : posts.length === 0 ? (
        <>
          <p className="com__vacio">
            {kind === 'tip' ? 'Aún no hay consejos de tus vecinos. ¡Comparte el primero!' : 'Aún no hay publicaciones de tus vecinos.'}
          </p>
          {ejemplos}
        </>
      ) : (
        <ul className="com__posts">
          {visibles.map((p) => (
            <PostItem key={p.id} p={p} onLike={() => like(p)} onBorrar={() => borrar(p)} />
          ))}
        </ul>
      )}
    </>
  )
}

function Estado({ status }: { status: EstadoPub }) {
  if (status === 'published') return null
  return status === 'pending' ? (
    <span className="com__estado com__estado--pendiente">
      <Clock3 aria-hidden="true" /> En revisión
    </span>
  ) : (
    <span className="com__estado com__estado--rechazado">
      <XCircle aria-hidden="true" /> No aprobada
    </span>
  )
}

function PostItem({ p, onLike, onBorrar }: { p: PostApi; onLike: () => void; onBorrar: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [comentarios, setComentarios] = useState<ComentarioApi[] | null>(null)
  const [nuevo, setNuevo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [conteo, setConteo] = useState(p.comments)

  async function abrir() {
    const nuevoEstado = !abierto
    setAbierto(nuevoEstado)
    if (nuevoEstado && comentarios === null) {
      try {
        setComentarios(await listarComentarios(p.id))
      } catch {
        setComentarios([])
      }
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (nuevo.trim().length < 3 || enviando) return
    setEnviando(true)
    setError(null)
    setAviso(null)
    try {
      const c = await comentar(p.id, nuevo.trim())
      setComentarios((l) => [...(l ?? []), c])
      if (c.status === 'published') setConteo((n) => n + 1)
      else setAviso('Tu comentario quedó en revisión.')
      setNuevo('')
    } catch (err) {
      setError(errorAlPublicar(err))
    } finally {
      setEnviando(false)
    }
  }

  async function quitar(c: ComentarioApi) {
    try {
      await borrarComentario(c.id)
      setComentarios((l) => l?.filter((x) => x.id !== c.id) ?? null)
      if (c.status === 'published') setConteo((n) => Math.max(0, n - 1))
    } catch {
      /* se queda */
    }
  }

  const publicado = p.status === 'published'

  return (
    <li className="com__post">
      <p className="com__autor">
        <span className="com__avatar com__avatar--mini" aria-hidden="true">
          {iniciales(p.author_alias)}
        </span>
        <span className="com__autor-nombre">{p.mine ? `${p.author_alias} (tú)` : p.author_alias}</span>
        <span className="com__autor-hace">· {haceCuanto(p.created_at)}</span>
        <Estado status={p.status} />
      </p>
      {p.title && <h3 className="com__post-titulo">{p.title}</h3>}
      <p className="com__post-texto">{p.text}</p>
      {p.flags.includes('health_note') && (
        <p className="com__nota-salud">
          <ShieldAlert aria-hidden="true" /> {NOTA_SALUD}
        </p>
      )}
      <div className="com__post-pie">
        <div className="com__reacciones">
          <button
            type="button"
            className={`com__reac${p.liked_by_me ? ' com__reac--on' : ''}`}
            onClick={onLike}
            aria-pressed={p.liked_by_me}
            disabled={!publicado}
          >
            <Heart aria-hidden="true" /> {p.likes}
            <span className="sr-only"> me gusta</span>
          </button>
          <button type="button" className="com__reac" onClick={abrir} aria-expanded={abierto} disabled={!publicado}>
            <MessageCircle aria-hidden="true" /> {conteo}
            <span className="sr-only"> comentarios</span>
          </button>
        </div>
        {p.mine && (
          <button type="button" className="com__borrar" onClick={onBorrar}>
            Borrar
          </button>
        )}
      </div>

      {abierto && (
        <div className="com__comentarios">
          {comentarios === null ? (
            <p className="com__cargando">
              <Loader2 className="spin" aria-hidden="true" /> Cargando comentarios…
            </p>
          ) : (
            <ul>
              {comentarios.map((c) => (
                <li key={c.id} className="com__comentario">
                  <p className="com__autor">
                    <span className="com__autor-nombre">{c.mine ? `${c.author_alias} (tú)` : c.author_alias}</span>
                    <span className="com__autor-hace">· {haceCuanto(c.created_at)}</span>
                    <Estado status={c.status} />
                  </p>
                  <p className="com__post-texto">{c.text}</p>
                  {c.flags.includes('health_note') && (
                    <p className="com__nota-salud">
                      <ShieldAlert aria-hidden="true" /> {NOTA_SALUD}
                    </p>
                  )}
                  {c.mine && (
                    <button
                      type="button"
                      className="com__borrar com__borrar--icono"
                      onClick={() => quitar(c)}
                      aria-label="Borrar mi comentario"
                    >
                      <Trash2 aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
              {comentarios.length === 0 && <li className="com__vacio">Sé la primera persona en comentar.</li>}
            </ul>
          )}
          <form className="com__comentar" onSubmit={enviar}>
            <label htmlFor={`com-${p.id}`} className="sr-only">
              Escribe un comentario
            </label>
            <input
              id={`com-${p.id}`}
              value={nuevo}
              maxLength={300}
              onChange={(e) => setNuevo(e.target.value)}
              placeholder="Escribe un comentario"
            />
            <button type="submit" className="com__btn-verde" disabled={nuevo.trim().length < 3 || enviando}>
              {enviando ? 'Revisando…' : 'Comentar'}
            </button>
          </form>
          {error && (
            <p className="com__form-error" role="alert">
              {error}
            </p>
          )}
          {aviso && (
            <p className="com__form-ok" role="status">
              {aviso}
            </p>
          )}
        </div>
      )}
    </li>
  )
}
