import { useId, useState } from 'react'
import { ChevronsLeftRight } from 'lucide-react'
import './ComparadorFotos.css'

/**
 * Antes / después con un deslizador: la foto del "después" se revela al arrastrar.
 * Se maneja con el dedo, el mouse o las flechas del teclado.
 */
export default function ComparadorFotos({
  antes,
  despues,
  lugar,
  inicial = 50,
}: {
  antes: string
  despues: string
  lugar: string
  inicial?: number
}) {
  const [pos, setPos] = useState(inicial)
  const id = useId()

  return (
    <div className="cmp" style={{ ['--pos' as string]: `${pos}%` }}>
      <img className="cmp__img" src={antes} alt={`${lugar}, antes de corregir`} draggable={false} />
      <img className="cmp__img cmp__img--despues" src={despues} alt={`${lugar}, después de corregir`} draggable={false} />
      <span className="cmp__tag cmp__tag--antes" aria-hidden="true">
        Antes
      </span>
      <span className="cmp__tag cmp__tag--despues" aria-hidden="true">
        Después
      </span>
      <span className="cmp__linea" aria-hidden="true">
        <span className="cmp__mango">
          <ChevronsLeftRight />
        </span>
      </span>
      <label className="sr-only" htmlFor={id}>
        Comparar antes y después de {lugar}
      </label>
      <input
        id={id}
        className="cmp__rango"
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-valuetext={`${pos} % del después visible`}
      />
    </div>
  )
}
