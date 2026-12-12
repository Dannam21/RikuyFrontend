import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { MapPin, Search, X } from 'lucide-react'
import { DISTRITOS, normalizar } from '../data/distritos'
import type { Distrito } from '../types'

type DistrictPickerProps = {
  value: Distrito | null
  onChange: (d: Distrito | null) => void
}

/** Buscador de distritos con teclado (↑ ↓ Enter Esc) y búsqueda sin tildes. */
export default function DistrictPicker({ value, onChange }: DistrictPickerProps) {
  const [query, setQuery] = useState(value?.nombre ?? '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const q = normalizar(query)
    if (!q) return DISTRITOS.slice(0, 8)
    return DISTRITOS.filter(
      (d) => normalizar(d.nombre).includes(q) || normalizar(d.departamento).includes(q),
    ).slice(0, 8)
  }, [query])

  function select(d: Distrito) {
    onChange(d)
    setQuery(d.nombre)
    setOpen(false)
  }

  function clear() {
    onChange(null)
    setQuery('')
    setOpen(true)
    inputRef.current?.focus()
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && open && results[active]) {
      e.preventDefault()
      select(results[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="picker">
      <label className="picker__label" htmlFor={`${listId}-input`}>
        <MapPin aria-hidden="true" /> Selecciona tu distrito
      </label>

      <div className={`field picker__field ${open ? 'picker__field--open' : ''}`}>
        <Search className="field__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
          placeholder="Escribe tu distrito"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
            setOpen(true)
            if (value && e.target.value !== value.nombre) onChange(null)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button type="button" className="field__toggle" onClick={clear} aria-label="Borrar">
            <X aria-hidden="true" />
          </button>
        )}
      </div>

      {open && (
        <ul className="picker__list" id={listId} role="listbox">
          {results.length === 0 && <li className="picker__empty">No encontramos ese distrito.</li>}
          {results.map((d, i) => (
            <li
              key={`${d.nombre}-${d.provincia}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`picker__option ${i === active ? 'picker__option--active' : ''}`}
              onMouseDown={(e) => {
                e.preventDefault()
                select(d)
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="picker__name">{d.nombre}</span>
              <span className="picker__region">
                {d.provincia}, {d.departamento}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
