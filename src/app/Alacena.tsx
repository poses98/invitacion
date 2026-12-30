'use client'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { busca } from '@/datos/busca'

type Uno = { id: string; nombre: string }
const letra = (n: string) => n.trim().normalize('NFD')[0]?.toUpperCase() ?? ''
const LIQUIDO = ['#a8241c', '#2f8f86', '#c4832a', '#6d8b38', '#7d3b63']
const FRASCO = ['M62 22V36C62 42 24 44 18 62C12 84 14 112 22 118H138C146 112 148 84 142 62C136 44 98 42 98 36V22Z', 'M64 22V40H34C24 40 20 46 20 54V110Q20 118 28 118H132Q140 118 140 110V54C140 46 136 40 126 40H96V22Z', 'M66 22V38C40 42 14 62 14 86C14 104 26 118 42 118H118C134 118 146 104 146 86C146 62 120 42 94 38V22Z']

/** Los nombres libres, como frascos en baldas: se pasan de lado, se salta por letra o se busca. */
export function Alacena({ de, hay, elige }: { de: string; hay: Uno[]; elige: (u: Uno) => void }) {
  const [texto, setTexto] = useState(''), [aqui, setAqui] = useState(''), riel = useRef<HTMLDivElement>(null), indice = useRef<HTMLDivElement>(null)
  const todos = useMemo(() => [...hay].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [hay]), salen = texto.trim() ? busca(todos, texto) : todos
  const letras = useMemo(() => [...new Set(todos.map((x) => letra(x.nombre)))], [todos]), muchos = hay.length > 8
  const suave = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
  const mira = () => {
    const r = riel.current; if (!r) return
    const x = r.getBoundingClientRect().left + 30, li = [...r.querySelectorAll<HTMLElement>('li')], fin = r.scrollLeft + r.clientWidth >= r.scrollWidth - 4
    setAqui((fin && r.scrollLeft > 0 ? li.at(-1) : li.find((l) => l.getBoundingClientRect().right > x))?.dataset.l ?? '')
  }
  useEffect(() => { riel.current?.scrollTo({ left: 0 }); mira() }, [texto, hay])
  const salta = (l: string, como: ScrollBehavior) => {
    const r = riel.current!, li = r.querySelector<HTMLElement>(`li[data-l="${CSS.escape(l)}"]`)
    if (li) r.scrollTo({ left: r.scrollLeft + li.getBoundingClientRect().left - r.getBoundingClientRect().left - 20, behavior: como })
  }
  const arrastra = (e: PointerEvent) => { const c = indice.current!.getBoundingClientRect(), i = Math.floor(((e.clientX - c.left) / c.width) * letras.length); salta(letras[Math.max(0, Math.min(letras.length - 1, i))], 'auto') }
  const pasa = (s: number) => riel.current!.scrollBy({ left: s * riel.current!.clientWidth * 0.8, behavior: suave() })
  return (
    <div className="alacena">
      {muchos && <form role="search" onSubmit={(e) => { e.preventDefault(); if (texto.trim() && salen.length === 1) elige(salen[0]) }}>
        <input className="campo menor" placeholder="Busca tu nombre" aria-label="Busca tu nombre" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" maxLength={40} value={texto} onChange={(e) => setTexto(e.target.value)}
          onFocus={(e) => { const s = e.currentTarget.closest('.cuerpo')!; if (matchMedia('(pointer: coarse)').matches) setTimeout(() => s.scrollIntoView({ block: 'start', behavior: suave() }), 250) }} />
      </form>}
      {salen.length ? <div ref={riel} className="riel" onScroll={mira}><ul className="nombres">{salen.map((u, i) => {
        const [uno, ...resto] = u.nombre.trim().split(/\s+/), dos = resto.join(' '), k = [...u.nombre].reduce((s, c) => s + c.charCodeAt(0), 0)
        return (
          <li key={u.id} data-l={letra(u.nombre)}>
            <button type="button" aria-label={u.nombre} onClick={() => elige(u)} style={{ '--liquido': LIQUIDO[k % 5], '--uno': `${Math.min(29, 220 / uno.length)}px`, '--dos': `${Math.min(17, 250 / (dos.length || 1))}px`, '--i': Math.min(i, 12) } as CSSProperties}>
              <svg viewBox="0 0 160 122" aria-hidden="true">
                <path className="corcho" d="M67 6Q80 2 93 6L91 24H69Z" /><path className="cristal" d={FRASCO[k % 3]} />
                <path className="papel" d="M14 48H50Q56 48 58 43Q80 33 102 43Q104 48 110 48H146Q147 57 156 58V98Q147 99 146 108H14Q13 99 4 98V58Q13 57 14 48Z" />
                <path className="filo" d="M18 52H52Q59 52 61 46Q80 38 99 46Q101 52 108 52H142Q144 60 152 62V94Q144 96 142 104H18Q16 96 8 94V62Q16 60 18 52Z" />
                <path className="filo" d="M70 48Q75 43 80 47Q85 51 90 46" />
              </svg>
              <span className="rotulo" aria-hidden="true"><b>{uno}</b>{dos && <i>{dos}</i>}</span>
            </button>
          </li>
        )
      })}</ul></div> : <p className="bajada" role="status">{hay.length ? 'No sale nadie así, o ya está elegido. Prueba con tu apellido.' : 'Ahora mismo no queda ningún nombre libre.'}</p>}
      {muchos && !texto.trim() && <div className="indice">
        <button type="button" className="paso" aria-label="Frascos anteriores" onClick={() => pasa(-1)}>‹</button>
        <div ref={indice} role="group" aria-label="Ir a una letra" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); arrastra(e) }} onPointerMove={(e) => { if (e.buttons) arrastra(e) }}>
          {letras.map((l) => <button key={l} type="button" aria-label={`Ir a la ${l}`} aria-current={l === aqui || undefined} onClick={(e) => { if (!e.detail) salta(l, suave()) }}>{l}</button>)}
        </div>
        <button type="button" className="paso" aria-label="Más frascos" onClick={() => pasa(1)}>›</button>
      </div>}
      <p className="ayuda">¿No está el tuyo? Avisa a {de}.</p>
    </div>
  )
}
