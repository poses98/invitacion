'use client'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Evento } from '@/datos/contrato'
import { pide } from '@/datos/pide'
import { cuandoEs, direccion } from '@/datos/reglas'
import type { Calles, Camino, Origen } from '@/motor/camino'
import { lim, mez, suave } from '@/motor/pluma'
import { Placa } from './Placa'

/** Lo que escribe scripts/mapa.py. */
export type DatosMapa = {
  ciudad: string; desde: string; metros: number; origen: Origen; caja: number[]; lugar: number[]; llegada: number[]; ruta: number[][]
  medias: string; finas: string; rio: string; zonas: string[]; rotulos: { t: string; x: number; y: number }[]
}
type Pie = { x: number; y: number; a: number; i: number; f: number }
const PASO = 15, TRAZO = 'M-.6-6.5C1.8-6.6 2.9-4 2.6-1.4 2.4.2 1.7 1 1.5 1.7L-1.7 1.5C-1.7.4-2.6-.8-2.7-2.6-2.8-4.8-2.2-6.4-.6-6.5ZM-1.6 2.9 1.4 3.1C1.7 5-0 6.4-.6 6.3-1.9 6-2 4.4-1.6 2.9Z'
/** Huellas alternas a los lados del camino. Si es largo, se ve desde más lejos (f) y se va acercando al llegar. */
function huellas(r: number[][]) {
  const h: Pie[] = [], L = r.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0), 0), F = Math.max(1, Math.min(2.8, L / 1650))
  let queda = 8, hecho = 0
  for (let k = 1; k < r.length; k++) {
    const [[x0, y0], [x1, y1]] = [r[k - 1], r[k]], l = Math.hypot(x1 - x0, y1 - y0) || 1e-6, ux = (x1 - x0) / l, uy = (y1 - y0) / l
    let f = 1
    for (; queda < l; queda += PASO * f) { f = mez(F, 1, suave(lim(((hecho + queda) / L - 0.6) / 0.35))); const s = (h.length % 2 ? 4.5 : -4.5) * f; h.push({ x: x0 + ux * queda - uy * s, y: y0 + uy * queda + ux * s, a: (Math.atan2(uy, ux) * 180) / Math.PI + 90, i: h.length % 2, f }) }
    queda -= l; hecho += l
  }
  // En la misma puerta no hay camino que andar: una sola huella.
  if (!h.length) { const [x, y] = r[r.length - 1]; h.push({ x, y, a: 0, i: 0, f: 1 }) }
  return h.length > 2 ? h.slice(0, -1) : h
}
const km = (m: number) => (m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('es-ES', { maximumFractionDigits: m < 20000 ? 1 : 0 })} km`)

type Va = '' | 'busca' | 'denegada' | 'imprecisa' | 'nada' | 'red'
const FALLO: Partial<Record<Va, string>> = {
  busca: 'Si me dejas ver dónde estás, los pasos salen de ahí. No se guarda ni sale de aquí.',
  denegada: 'Tu navegador no me deja ver dónde estás. Dale permiso de ubicación en los ajustes del móvil o de esta página.',
  imprecisa: 'Tu móvil solo me da una zona aproximada. Activa la ubicación exacta para tu navegador.',
  nada: 'No encuentro tu ubicación. Mira si la tienes encendida.', red: 'No he podido cargar las calles.',
}
const sitio = (o: PositionOptions) => new Promise<GeolocationPosition>((ok, mal) => navigator.geolocation.getCurrentPosition(ok, mal, o))

/** Al llegar al mapa pide la ubicación; con ella, los pasos salen de donde esté cada uno. */
function useCamino(zona: RefObject<HTMLElement | null>, d: DatosMapa) {
  const [cam, setCam] = useState<Camino | null>(null), [va, setVa] = useState<Va>(''), pedido = useRef(false)
  const busca = useCallback(async () => {
    pedido.current = true; setVa('busca')
    if (!navigator.geolocation) return setVa('nada')
    let q: GeolocationCoordinates
    try {
      // Primero el GPS; si tarda o no hay, lo que sepa el móvil por la wifi.
      q = (await sitio({ enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 }).catch((e: GeolocationPositionError) => { if (e.code === 1) throw e; return sitio({ enableHighAccuracy: false, timeout: 15000, maximumAge: 900000 }) })).coords
    } catch (e) { return setVa((e as GeolocationPositionError).code === 1 ? 'denegada' : 'nada') }
    const [s, w, n, e] = d.caja, cerca = q.latitude > s && q.latitude < n && q.longitude > w && q.longitude < e
    // Con un error de kilómetros no se puede trazar un camino a pie.
    if (cerca && q.accuracy > 2500) return setVa('imprecisa')
    try {
      const [{ camino }, calles] = await Promise.all([import('@/motor/camino'), cerca ? pide<Calles>('/api/calles') : { nudos: [], aristas: [], rio: [] }])
      setCam(camino(calles, d.origen, q.latitude, q.longitude, [d.llegada[0], d.llegada[1]])); setVa('')
    } catch (e) { console.warn('mapa:', e); setVa('red') }
  }, [d])
  useEffect(() => {
    const z = zona.current!
    const io = new IntersectionObserver(([e]) => {
      // Con el atajo se pasa por encima: no es momento de preguntar nada.
      if (!e.isIntersecting || pedido.current || document.documentElement.dataset.viaja !== undefined) return
      io.disconnect(); void busca()
    }, { rootMargin: '0px 0px -45% 0px' })
    const otra = () => { io.unobserve(z); if (!pedido.current) io.observe(z) }
    io.observe(z); addEventListener('finviaje', otra)
    return () => { removeEventListener('finviaje', otra); io.disconnect() }
  }, [zona, busca])
  return { cam, va, busca }
}

/** El mapa solo vale para el sitio con el que se hizo. Con otro, sale la dirección sin dibujo. */
const esDe = (d: DatosMapa, e: Evento) => !!e.lugar && Math.abs(e.lugar[0] - d.lugar[0]) < 0.0006 && Math.abs(e.lugar[1] - d.lugar[1]) < 0.0008
export function Mapa({ d, evento }: { d: DatosMapa; evento: Evento }) {
  return esDe(d, evento) ? <Dibujo d={d} evento={evento} /> : <section className="mapa sin-dibujo"><Donde evento={evento} /></section>
}
function Donde({ evento: e, tramo, children }: { evento: Evento; tramo?: string; children?: ReactNode }) {
  const calle = direccion(e)
  return (
    <div className="donde">
      <h2>{e.sitio}</h2>
      <p><strong>{cuandoEs(e)}</strong>{calle && `${calle}. `}{tramo && <span role="status">{tramo}</span>}</p>
      {children}
      <Placa href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.lugar ? e.lugar.join(',') : `${e.sitio}, ${calle}`)}`}>Cómo llegar</Placa>
      {tramo && <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© colaboradores de OpenStreetMap</a>}
    </div>
  )
}

function Dibujo({ d, evento }: { d: DatosMapa; evento: Evento }) {
  const zona = useRef<HTMLElement>(null), svg = useRef<SVGSVGElement>(null), escoba = useRef<SVGGElement>(null)
  const { cam, va, busca } = useCamino(zona, d), ruta = cam?.ruta ?? d.ruta
  const pies = useMemo(() => huellas(ruta), [ruta])
  useEffect(() => {
    const z = zona.current!, s = svg.current!, quieto = matchMedia('(prefers-reduced-motion: reduce)'), hs = [...s.querySelectorAll<SVGElement>('[data-pie]')], op = hs.map(() => '0')
    hs.forEach((h) => h.setAttribute('opacity', '0'))
    const xs = ruta.map((p) => p[0]), ys = ruta.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    let id = 0, P = -1, n = 0, ve = false, W = 0, antes = 0
    const pinta = (ms = performance.now()) => {
      id = ve ? requestAnimationFrame(pinta) : 0
      const dt = Math.min(0.05, (ms - antes) / 1000); antes = ms
      const c = z.getBoundingClientRect(), H = s.clientHeight, meta = quieto.matches ? 1 : lim(-c.top / Math.max(1, c.height - H)), N = hs.length
      const quiere = (1 - (1 - lim((meta - 0.1) / 0.72)) ** 1.6) * N
      if (Math.abs(meta - P) < 0.0004 && Math.abs(quiere - n) < 0.01 && W === s.clientWidth) return
      P = P < 0 || quieto.matches ? meta : P + (meta - P) * 0.16; W = s.clientWidth
      // Por mucho que se baje de golpe, se anda a paso de persona, y los últimos pasos, despacio.
      const ritmo = Math.min(Math.max(13, N / 4.5), 1.5 + (N - n) * 0.8)
      n = quieto.matches || quiere < n ? quiere : Math.min(quiere, n + ritmo * dt)
      const k = W / H, ancho = k > 1, anda = n / N, j = Math.min(N - 1, Math.floor(n)), a = pies[j], b = pies[Math.min(N - 1, j + 1)], r = Math.min(1, n - j), yo = { x: mez(a.x, b.x, r), y: mez(a.y, b.y, r), f: mez(a.f, b.f, r) }
      hs.forEach((h, i) => { const v = i < n ? Math.max(0.5, 1 - (n - i) * 0.05).toFixed(2) : '0'; if (v !== op[i]) h.setAttribute('opacity', (op[i] = v)) })
      const llega = anda > 0.985; s.toggleAttribute('data-llega', llega)
      escoba.current?.setAttribute('transform', `translate(${yo.x.toFixed(1)} ${yo.y.toFixed(1)}) rotate(${a.a.toFixed(0)}) scale(${(yo.f * 1.5).toFixed(2)})`)
      // La cámara: primero se ve de dónde se sale, luego sigue los pasos y se para en el sitio.
      const u = suave(lim(Math.min(P / 0.45, cam ? anda * 5 + lim(P / 0.1) * 0.15 : 9))), todo = Math.max(ancho ? 1500 : 800, cam ? (x1 - x0) * 1.35 : 0, cam ? (y1 - y0) * 1.9 * k : 0), w = mez(todo, (ancho ? 760 : 330) * yo.f, u), h = w / k
      const X = mez((x0 + x1) / 2, llega ? d.llegada[0] : yo.x, u), Y = mez((y0 + y1) / 2 + h * (cam ? 0.13 : 0.06), yo.y, u)
      s.setAttribute('viewBox', `${(X - w * (ancho ? mez(0.5, 0.64, u) : 0.5)).toFixed(1)} ${(Y - h * (ancho ? 0.5 : 0.46)).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`)
      s.style.setProperty('--px', String(w / W)); s.toggleAttribute('data-lejos', w > (ancho ? 2300 : 1200))
    }
    const io = new IntersectionObserver(([e]) => { ve = e.isIntersecting; cancelAnimationFrame(id); if (ve) pinta() }); io.observe(z)
    return () => { ve = false; cancelAnimationFrame(id); io.disconnect() }
  }, [d, pies, ruta, cam])
  const min = cam ? Math.max(1, Math.round(cam.metros / 78)) : 0
  const tramo = !cam ? `A unos ${Math.max(1, Math.round(d.metros / 78))} minutos andando de ${d.desde}.` : cam.vuela ? `Estás a ${km(cam.metros)}: mejor en escoba.` : cam.metros < 60 ? 'Estás casi en la puerta.' : `Desde donde estás hay ${km(cam.metros)}: ${min < 60 ? `${min} ${min === 1 ? 'minuto' : 'minutos'}` : `${Math.floor(min / 60)} h${min % 60 ? ` y ${min % 60} min` : ''}`} andando.`
  return (
    <section ref={zona} className="mapa">
      <div className="hoja">
        <svg ref={svg} viewBox="110 -170 640 1380" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Mapa de ${d.ciudad} con unas pisadas que van de ${cam ? 'donde estás' : d.desde} a ${evento.sitio}`}>
          <g className="zonas">{d.zonas.map((z) => <path key={z} d={z} />)}</g>
          {cam && <><path className="finas" d={cam.calles} /><path className="medias" d={cam.mayores} /></>}<path className="rio" d={cam?.rio || d.rio} /><path className="finas" d={d.finas} /><path className="medias" d={d.medias} />
          <g className="rotulos">
            {d.rotulos.map((r) => <text key={r.t} x={r.x} y={r.y} textAnchor="middle">{r.t}</text>)}
          </g>
          {pies.map((h, i) => (
            <g key={i} data-pie="" opacity="0" transform={`translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) rotate(${h.a.toFixed(0)}) scale(${(h.i ? h.f : -h.f).toFixed(2)} ${h.f.toFixed(2)})`}>
              {cam?.vuela ? <path className="chispa" d="M0-5 1.2-1.2 5 0 1.2 1.2 0 5-1.2 1.2-5 0-1.2-1.2Z" /> : <path d={TRAZO} />}
            </g>
          ))}
          {cam && !cam.vuela && <g className="salida" transform={`translate(${ruta[0][0].toFixed(1)} ${ruta[0][1].toFixed(1)})`}><circle style={{ r: 'calc(6px * var(--px, 1))' }} /><text style={{ translate: 'calc(11px * var(--px, 1)) calc(-8px * var(--px, 1))' }}>Tú</text></g>}
          {cam?.vuela && <g ref={escoba} className="escoba"><path className="palo" d="M0-22C1-8-1 0 0 10" /><path className="pelo" d="M-2 8C-7 14-7 22-5 29L-2 26 0 30 2 26 5 29C7 22 7 14 2 8Z" /><path className="palo" d="M-3 11H3" /></g>}
          <g className="llegada" transform={`translate(${d.llegada[0]} ${d.llegada[1]})`}>
            <circle r="26" className="halo" /><circle r="4.5" /><text x="9" y="-7">{evento.sitio.length > 14 ? evento.sitio.split(' ').filter((x) => x.length > 3)[0] ?? evento.sitio : evento.sitio}</text>
          </g>
        </svg>
        <Donde evento={evento} tramo={tramo}>
          {va && <p className="permiso" role="status">{FALLO[va]}{va !== 'busca' && <> <button type="button" onClick={busca}>Probar otra vez</button></>}</p>}
        </Donde>
      </div>
    </section>
  )
}
