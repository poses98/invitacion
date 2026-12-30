'use client'
import { useEffect, useRef, useState } from 'react'
import type { Evento } from '@/datos/contrato'
import { useMedio } from '@/datos/Datos'

const DICE = ['Atrápala si puedes.', 'Uy, casi.', 'Es más rápida que tú.', 'Ya se cansa. ¡Ahora!']
function Secreto({ s }: { s: Evento['secreto'] }) {
  const src = useMedio(s.medio)
  return (
    <figure className="secreto" data-sin-foto={!s.medio || undefined}>
      {s.medio && <img src={src} width={s.medio.an} height={s.medio.al} alt="La foto secreta" />}
      <figcaption><strong>La tienes.</strong> {s.texto}</figcaption>
    </figure>
  )
}
/** Cruza volando; quien la atrapa ve un secreto. */
export function Snitch({ secreto }: { secreto: Evento['secreto'] }) {
  const zona = useRef<HTMLElement>(null), bicho = useRef<HTMLButtonElement>(null)
  const [cazada, setCazada] = useState(false), [fallos, setFallos] = useState(0)
  const vale = useRef<(x: number, y: number) => boolean>(() => true)
  useEffect(() => {
    const z = zona.current!, b = bicho.current
    if (cazada || !b || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0, t = 0, antes = 0, susto = 0, x0 = 0, X = 0, Y = 0, ox = 0, oy = 0, mx = 0, my = 0, esquivas = 3, esquivo = -1e4
    const dedo = matchMedia('(pointer: coarse)').matches
    const vuela = (ms: number) => {
      id = requestAnimationFrame(vuela)
      const dt = Math.min(0.05, (ms - antes) / 1000 || 0); antes = ms
      susto *= Math.exp(-dt * 1.6); t += dt * ((dedo ? (esquivas ? 1.75 : 1.2) : 1) + susto * 2.2)
      const W = z.clientWidth, H = z.clientHeight
      const x = W * (0.5 + 0.3 * Math.sin(t * 0.83) + 0.1 * Math.sin(t * 2.1 + 1)), y = H * (0.42 + 0.2 * Math.sin(t * 1.27 + 0.6) + 0.06 * Math.sin(t * 3.3))
      // Tras un quiebro va disparada a otro sitio y vuelve poco a poco a su vuelo.
      mx *= Math.exp(-dt * 0.8); my *= Math.exp(-dt * 0.8); ox += (mx - ox) * (1 - Math.exp(-dt * 11)); oy += (my - oy) * (1 - Math.exp(-dt * 11))
      X = Math.max(50, Math.min(W - 50, x + ox)); Y = Math.max(60, Math.min(H - 60, y + oy))
      b.style.transform = `translate(${X}px, ${Y}px) translate(-50%, -50%) rotate(${Math.max(-18, Math.min(18, (X - x0) * 2.2))}deg)`; x0 = X
    }
    const io = new IntersectionObserver(([e]) => { cancelAnimationFrame(id); if (e.isIntersecting) { antes = performance.now(); id = requestAnimationFrame(vuela) } }); io.observe(z)
    // Con el ratón se asusta un par de veces; con el dedo esquiva tres veces y luego se cansa.
    let sustos = 2
    const huye = (e: PointerEvent) => { if (e.pointerType === 'mouse' && sustos-- > 0) susto = 2.4 }
    b.addEventListener('pointerenter', huye)
    const toca = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || !esquivas) return
      const c = z.getBoundingClientRect(), px = e.clientX - c.left, py = e.clientY - c.top
      if (Math.hypot(px - X, py - Y) > 105) return
      esquivas--; esquivo = performance.now(); setFallos(3 - esquivas)
      // De varios sitios a la vista, el que quede más lejos del dedo.
      const alto = Math.max(80, 90 - c.top), bajo = Math.max(alto + 40, Math.min(c.height - 70, innerHeight - c.top - 90))
      const [nx, ny] = Array.from({ length: 5 }, () => [60 + Math.random() * (c.width - 120), alto + Math.random() * (bajo - alto)]).sort((p, q) => Math.hypot(q[0] - px, q[1] - py) - Math.hypot(p[0] - px, p[1] - py))[0]
      mx = ox + nx - X; my = oy + ny - Y
    }
    z.addEventListener('pointerdown', toca)
    // Hay que darle a la bola, no a las alas; y no vale el toque que acaba de esquivar.
    vale.current = (cx, cy) => { if (!dedo) return true; const c = z.getBoundingClientRect(); return performance.now() - esquivo > 450 && Math.hypot(cx - c.left - X, cy - c.top - Y) < 48 }
    return () => { cancelAnimationFrame(id); io.disconnect(); z.removeEventListener('pointerdown', toca); vale.current = () => true; b.removeEventListener('pointerenter', huye) }
  }, [cazada])
  return (
    <section ref={zona} className="vuelo" data-cazada={cazada || undefined}>
      {!cazada ? (
        <>
          <p role="status">{DICE[fallos]}</p>
          <button ref={bicho} type="button" className="snitch" onClick={(e) => { if (!e.detail || vale.current(e.clientX, e.clientY)) setCazada(true) }} aria-label="Atrapar la bola con alas">
            <svg viewBox="-100 -60 200 120" aria-hidden="true">
              <g className="ala"><path d="M-17-7C-34-32-62-46-97-45-88-39-83-35-80-30-87-31-90-30-94-28-82-24-75-20-71-14-77-14-80-12-83-9-63-4-42 0-18 3Z" /><path className="nervio" d="M-19-3C-40-22-62-33-88-41M-20 0C-42-14-62-20-84-26M-20 2C-40-6-58-9-76-9" /></g>
              <g className="ala der"><path d="M17-7C34-32 62-46 97-45 88-39 83-35 80-30 87-31 90-30 94-28 82-24 75-20 71-14 77-14 80-12 83-9 63-4 42 0 18 3Z" /><path className="nervio" d="M19-3C40-22 62-33 88-41M20 0C42-14 62-20 84-26M20 2C40-6 58-9 76-9" /></g>
              <circle r="20" fill="#d9a94e" /><path d="M-20 0A20 20 0 0 0 20 0 20 13 0 0 1-20 0Z" fill="#8f6120" /><path d="M-19-5C-8 3 8 3 19-5M0-20C-9-8-9 8 0 20M0-20C9-8 9 8 0 20" fill="none" stroke="#5a3a10" strokeWidth="1.6" /><path d="M-12-9A15 15 0 0 1-3-15" fill="none" stroke="#fff6d8" strokeWidth="3.4" strokeLinecap="round" />
            </svg>
          </button>
        </>
      ) : (
        <div role="status"><Secreto s={secreto} /></div>
      )}
    </section>
  )
}
