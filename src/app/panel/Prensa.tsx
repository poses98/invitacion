'use client'
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { Noticia, Prensa } from '@/datos/contrato'
import { TOPE } from '@/datos/reglas'
import { PonMedio } from './Medio'

const EN_BLANCO: Prensa = { cabecera: 'El Periódico', faldon: ['', 'Edición especial', ''], noticias: [{ id: 'portada', entrada: '', titular: '', texto: '', medio: null, pie: '', recuadro: false }] }
const nueva = (): Noticia => ({ id: 'n' + Date.now().toString(36), entrada: '', titular: '', texto: '', medio: null, pie: '', recuadro: false })

function EditaNoticia({ n, i, son, pon, mueve, agarra, cogida, quita, sube, abierta }: { sube: (si: boolean) => void; n: Noticia; i: number; son: number; pon: (p: Partial<Noticia>) => void; mueve: (d: number) => void; agarra: (e: PointerEvent) => void; cogida: boolean; quita: () => void; abierta: boolean }) {
  const [seguro, setSeguro] = useState(false)
  return (
    <li data-id={n.id} data-cogida={cogida || undefined}>
      <span className="asa" title="Arrastra para ordenar" aria-hidden="true" onPointerDown={agarra}><svg viewBox="0 0 20 20"><path d="M3 5H17M3 10H17M3 15H17" /></svg></span>
      <span className="flechas"><button type="button" disabled={!i} aria-label={`Subir: ${n.titular || n.entrada || 'sin titular'}`} onClick={() => mueve(-1)}>↑</button><button type="button" disabled={i === son - 1} aria-label={`Bajar: ${n.titular || n.entrada || 'sin titular'}`} onClick={() => mueve(1)}>↓</button></span>
      <details open={abierta || undefined}>
        <summary><b>{n.titular || n.entrada || 'Noticia sin titular'}</b><span>{i ? (n.recuadro ? 'Recuadro' : 'Noticia') : 'Portada'}</span></summary>
        <div className="edita">
          <label>Titular<textarea name="titular" rows={3} maxLength={TOPE.titular} value={n.titular} onChange={(e) => pon({ titular: e.target.value })} /></label>
          <label>Palabras grandes antes del titular (opcional)<input name="entrada" maxLength={TOPE.entrada} placeholder="Se busca:" value={n.entrada} onChange={(e) => pon({ entrada: e.target.value })} /></label>
          <label>Texto (opcional)<textarea name="texto" rows={7} maxLength={TOPE.texto} value={n.texto} onChange={(e) => pon({ texto: e.target.value })} /></label>
          <PonMedio sube={sube} m={n.medio} pon={(medio) => pon({ medio })} />
          {n.medio && <label>Pie de foto (opcional)<input name="pie" maxLength={TOPE.pie} value={n.pie} onChange={(e) => pon({ pie: e.target.value })} /></label>}
          {i > 0 && <label className="marca"><input type="checkbox" checked={n.recuadro} onChange={(e) => pon({ recuadro: e.target.checked })} />En un recuadro, como un anuncio</label>}
          <div className="fila"><button type="button" className="borra" disabled={son === 1} onClick={() => (seguro ? quita() : setSeguro(true))}>{seguro ? 'Pulsa otra vez para quitarla' : 'Quitar'}</button></div>
        </div>
      </details>
    </li>
  )
}

export function EditaPrensa({ prensa, guarda, espera }: { prensa: Prensa | null; guarda: (p: Prensa | null, bien: (p: Prensa | null) => void) => void; espera: boolean }) {
  const [p, setP] = useState(prensa ?? EN_BLANCO), [seguro, setSeguro] = useState(false), [subiendo, setSubiendo] = useState(0), [ya, setYa] = useState(''), [abierta, setAbierta] = useState(''), [cogida, setCogida] = useState(''), ul = useRef<HTMLUListElement>(null)
  const cambiado = JSON.stringify(p) !== JSON.stringify(prensa ?? EN_BLANCO)
  useEffect(() => { if (!cambiado) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f) }, [cambiado])
  const lista = (f: (l: Noticia[]) => Noticia[]) => { setYa(''); setP((x) => ({ ...x, noticias: f(x.noticias) })) }
  const mueve = (id: string, s: number) => lista((l) => { const r = [...l], j = r.findIndex((x) => x.id === id); if (r[j + s]) [r[j], r[j + s]] = [r[j + s], r[j]]; return r })
  const alMover = useRef(mueve); alMover.current = mueve
  // Se escucha en la ventana: al cambiar de sitio, la fila arrastrada pierde el dedo.
  useEffect(() => {
    if (!cogida) return
    let id = 0, y = -1
    const sigue = (e: globalThis.PointerEvent) => { y = e.clientY }, suelta = () => setCogida('')
    const paso = () => {
      id = requestAnimationFrame(paso); if (y < 0) return
      if (y < 70) scrollBy(0, -9); else if (y > innerHeight - 130) scrollBy(0, 9)
      const li = [...ul.current!.children], j = li.findIndex((x) => (x as HTMLElement).dataset.id === cogida), medio = (x?: Element) => { const c = x?.getBoundingClientRect(); return c && c.top + c.height / 2 }
      const antes = medio(li[j - 1]), luego = medio(li[j + 1])
      if (antes !== undefined && y < antes) alMover.current(cogida, -1); else if (luego !== undefined && y > luego) alMover.current(cogida, 1)
    }
    paso(); addEventListener('pointermove', sigue); addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta)
    return () => { cancelAnimationFrame(id); removeEventListener('pointermove', sigue); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', suelta) }
  }, [cogida])
  return (
    <form className="prensa" onSubmit={(e) => { e.preventDefault(); guarda(p, (n) => { setP(n ?? EN_BLANCO); setYa('Guardado. Se ve al recargar la web.') }) }}>
      <label>Nombre del periódico<input name="cabecera" maxLength={TOPE.cabecera} value={p.cabecera} onChange={(e) => { setYa(''); setP({ ...p, cabecera: e.target.value }) }} /></label>
      <fieldset><legend>Línea de debajo</legend>{p.faldon.map((f, i) => <input key={i} aria-label={['Izquierda', 'Centro', 'Derecha'][i]} maxLength={TOPE.faldon} value={f} onChange={(e) => { setYa(''); setP({ ...p, faldon: p.faldon.map((x, j) => (j === i ? e.target.value : x)) }) }} />)}</fieldset>
      <p>Arrastra o usa las flechas para ordenar. La primera es la portada.</p>
      <ul ref={ul}>{p.noticias.map((n, i) => <EditaNoticia key={n.id} n={n} i={i} son={p.noticias.length} abierta={n.id === abierta} sube={(si) => setSubiendo((x) => x + (si ? 1 : -1))}
        pon={(q) => lista((l) => l.map((x) => (x.id === n.id ? { ...x, ...q } : x)))} quita={() => lista((l) => l.filter((x) => x.id !== n.id))}
        mueve={(s) => mueve(n.id, s)} cogida={n.id === cogida} agarra={(e) => { e.preventDefault(); setCogida(n.id) }} />)}</ul>
      <div className="fila">
        {p.noticias.length < TOPE.noticias && <button type="button" onClick={() => { const n = nueva(); setAbierta(n.id); lista((l) => [...l, n]) }}>Añadir noticia</button>}
        {prensa && <button type="button" className="borra" disabled={espera} onClick={() => (seguro ? guarda(null, () => { setSeguro(false); setP(EN_BLANCO); setYa('La invitación ya no lleva periódico.') }) : setSeguro(true))}>{seguro ? 'Pulsa otra vez: se borran las noticias' : 'Quitar el periódico'}</button>}
      </div>
      <div className="guarda" data-cambiado={cambiado || undefined}><button className="fuerte" disabled={espera || !cambiado || subiendo > 0}>{espera ? 'Guardando…' : 'Guardar el periódico'}</button><p role="status">{ya || (cambiado ? 'Hay cambios sin guardar.' : '')}</p></div>
    </form>
  )
}
