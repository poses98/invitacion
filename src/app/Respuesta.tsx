'use client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Cena, Contesta, Estado } from '@/datos/contrato'
import { useDatos } from '@/datos/Datos'
import { puntos, transforma, type Puntos } from '@/motor/palabras'
import { Alacena } from './Alacena'
import { Placa } from './Placa'

type Borrador = Partial<Contesta> & { con?: boolean }
type Paso = 'viene' | 'cena' | 'con' | 'nombre' | 'sucena' | 'mensaje'

const DICE = (de: string): Record<string, string> => ({
  red: 'No hay conexión. Lo que has puesto sigue aquí: prueba otra vez.', cogido: 'Alguien acaba de elegir ese nombre. Si eras tú desde otro móvil, avisa a ' + de + '.',
  cerrado: 'El plazo se acaba de cerrar. Escribe a ' + de + '.', muchos: 'Demasiados intentos. Espera un rato.', sin_nombre: 'Tu nombre se ha liberado. Recarga y elígelo otra vez.',
})
const di = (de: string) => (e: Error | null) => e && (DICE(de)[e.message] ?? 'Algo ha fallado. Lo que has puesto sigue aquí: prueba otra vez.')
const CUANDO = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' })
const guarda = (c: Borrador | null) => { try { if (c) localStorage.setItem('borrador', JSON.stringify(c)); else localStorage.removeItem('borrador') } catch {} }
const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const DURA = 1250

function Opciones<T extends string>({ hay, valor, elige }: { hay: [T, string][]; valor?: T | null; elige: (v: T) => void }) {
  return <div className="opciones">{hay.map(([v, t]) => (
    <button key={v} type="button" aria-pressed={valor === v} onClick={() => elige(v)}>{t}<svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true"><path d="M2 7C20 3 38 9 55 6S85 4 98 6" /></svg></button>
  ))}</div>
}

export function Respuesta({ nombre, inicial, hueco, alConfirmar }: { nombre: string; inicial: Estado; hueco: RefObject<HTMLDivElement | null>; alConfirmar: (si: boolean, claro: number) => void }) {
  const datos = useDatos(), dice = di(nombre), caja = useQueryClient(), seccion = useRef<HTMLElement>(null), cuerpo = useRef<HTMLDivElement>(null), polvo = useRef<HTMLCanvasElement>(null), antes = useRef<Puntos | null>(null)
  const { data: e } = useQuery({ queryKey: ['yo'], queryFn: () => datos.estado(), initialData: inicial, staleTime: 15000, retry: 1 })
  const [elegido, setElegido] = useState<{ id: string; nombre: string } | null>(null), [cambia, setCambia] = useState(false)
  const [c, setC] = useState<Borrador>({}), [paso, setPaso] = useState<Paso>('viene'), [falta, setFalta] = useState('')

  /** Todo cambio de pantalla pasa por aquí: guarda la forma de las palabras que se van. */
  const pasa = useCallback((f: () => void) => { antes.current = quieto() || !cuerpo.current ? [] : puntos(cuerpo.current, innerWidth > 800 ? 2600 : 1700); f() }, [])
  const alFallar = (x: Error) => { if (x.message === 'clave' || x.message === 'demo') location.reload(); if (x.message === 'cogido') pasa(() => setElegido(null)); if (['cogido', 'ya_tienes', 'cerrado'].includes(x.message)) void caja.invalidateQueries({ queryKey: ['yo'] }) }
  const reserva = useMutation({ networkMode: 'always', mutationFn: (id: string) => datos.reserva(id), onSuccess: (n) => pasa(() => { caja.setQueryData(['yo'], n); setPaso('viene') }), onError: alFallar })
  const envia = useMutation({ networkMode: 'always', mutationFn: (r: Contesta) => datos.responde(r), onSuccess: (n) => pasa(() => { caja.setQueryData(['yo'], n); guarda(null); setCambia(false) }), onError: alFallar })
  const r = e.yo?.respuesta, confirmado = !!r
  useEffect(() => { try { const b = localStorage.getItem('borrador'); if (b) setC(JSON.parse(b)) } catch {} }, [])

  const hayCena = e.cena.estado !== 'descartada', firme = e.cena.estado === 'confirmada'
  const cenaFija = firme ? [e.cena.hora && `a las ${e.cena.hora}`, e.cena.sitio && `en ${e.cena.sitio}`].filter(Boolean).join(' ') : ''
  const CENA: [Cena, string][] = firme ? [['si', 'Sí'], ['no', 'No']] : [['si', 'Sí'], ['segun', 'Según el plan'], ['no', 'No']]
  const pasos = (b: Borrador): Paso[] => {
    const va = b.viene !== false || (hayCena && b.cena !== 'no'), con = va && !!e.yo?.masUno
    return (['viene', hayCena && 'cena', con && 'con', con && b.con && 'nombre', con && b.con && hayCena && 'sucena', 'mensaje'] as const).filter((x): x is Paso => !!x)
  }
  const lista = pasos(c), k = Math.max(0, lista.indexOf(paso))
  const pon = (p: Borrador) => { const n = { ...c, ...p }; guarda(n); setC(n); return n }
  const sigue = (p: Borrador) => pasa(() => { const l = pasos(pon(p)); setFalta(''); setPaso(l[Math.min(l.length - 1, l.indexOf(paso) + 1)]) })
  const vuelve = () => pasa(() => { envia.reset(); setFalta(''); setPaso(lista[k - 1]) })

  const preguntando = !!e.yo && !e.cerrado && (!r || cambia)
  const vista = !e.yo ? (e.cerrado ? 'tarde' : elegido ? 'eres' : 'quien') : preguntando ? lista[k] : r ? 'hecho' : 'tarde'
  // El humo se va aclarando con cada respuesta; blanco del todo, solo al confirmar.
  const claro = confirmado ? 1 : preguntando ? (k / lista.length) * 0.55 : 0
  useEffect(() => alConfirmar(confirmado, claro), [confirmado, claro, alConfirmar])

  useLayoutEffect(() => {
    const de = antes.current, q = cuerpo.current!; antes.current = null
    if (!de) return
    const s = seccion.current!; if (Math.abs(s.getBoundingClientRect().top) > 30) s.scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth' })
    q.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    if (!de.length) return
    const para = transforma(polvo.current!, de, puntos(q, de.length), DURA)
    const an = q.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { duration: DURA })
    return () => { para(); an.cancel() }
  }, [vista])

  const manda = () => { const l = pasos(c), con = l.includes('nombre'); envia.mutate({ viene: c.viene === true, cena: (hayCena && c.cena) || 'no', masNombre: (con && c.masNombre) || '', masCena: (con && c.masCena) || null, mensaje: c.mensaje ?? '' }) }
  const su = c.masNombre?.trim()
  const V: Record<string, () => ReactNode> = {
    tarde: () => <><h2 tabIndex={-1}>La lista ya está cerrada</h2><p className="bajada">Si te apetece venir, escribe a {nombre}.</p></>,
    quien: () => <>
      <h2 tabIndex={-1}>¿Quién eres?</h2>
      {reserva.error && <p className="fallo" role="alert">{dice(reserva.error)}</p>}
      <Alacena de={nombre} hay={e.libres} elige={(l) => pasa(() => { reserva.reset(); setElegido(l) })} />
    </>,
    eres: () => <>
      <h2 tabIndex={-1}>¿Eres {elegido?.nombre}?</h2>
      <div className="acciones"><Placa espera={reserva.isPending} onClick={() => reserva.mutate(elegido!.id)}>{reserva.isPending ? 'Un momento…' : 'Sí, soy yo'}</Placa><button type="button" className="hilo" onClick={() => pasa(() => { setElegido(null); reserva.reset() })}>No, volver</button></div>
      <p className="fallo" role="alert">{dice(reserva.error)}</p>
    </>,
    viene: () => <><h2 tabIndex={-1}>{e.yo!.nombre}, ¿vienes?</h2><Opciones valor={c.viene === undefined ? null : c.viene ? 'si' : 'no'} hay={[['si', 'Sí, voy'], ['no', 'No puedo']]} elige={(v) => sigue({ viene: v === 'si' })} /></>,
    cena: () => <><h2 tabIndex={-1}>{c.viene === false ? '¿Y a cenar?' : '¿Te quedas a cenar?'}</h2><p className="ayuda">{firme ? `Hay cena${cenaFija && ` ${cenaFija}`}.` : 'No está confirmada: depende de cuántos os animéis.'}</p><Opciones valor={c.cena} hay={CENA} elige={(cena) => sigue({ cena })} /></>,
    con: () => <><h2 tabIndex={-1}>¿Vienes con alguien?</h2><Opciones valor={c.con === undefined ? null : c.con ? 'si' : 'no'} hay={[['no', 'Voy por mi cuenta'], ['si', 'Con acompañante']]} elige={(v) => sigue(v === 'si' ? { con: true } : { con: false, masNombre: '', masCena: null })} /></>,
    nombre: () => <form noValidate onSubmit={(x) => { x.preventDefault(); if (!su) return setFalta('Falta su nombre.'); sigue({}) }}>
      <h2 tabIndex={-1}><label htmlFor="su">¿Cómo se llama?</label></h2><input id="su" className="campo" maxLength={40} autoComplete="off" enterKeyHint="next" value={c.masNombre ?? ''} onChange={(x) => pon({ masNombre: x.target.value })} /><div className="acciones"><Placa>Siguiente</Placa></div>
    </form>,
    sucena: () => <><h2 tabIndex={-1}>¿{su} se queda a cenar?</h2><Opciones valor={c.masCena} hay={CENA} elige={(masCena) => sigue({ masCena })} /></>,
    mensaje: () => <form onSubmit={(x) => { x.preventDefault(); manda() }}>
      <h2 tabIndex={-1}><label htmlFor="me">¿Me dices algo?</label></h2><textarea id="me" className="campo menor" rows={2} maxLength={500} placeholder="Solo si quieres" value={c.mensaje ?? ''} onChange={(x) => pon({ mensaje: x.target.value })} /><div className="acciones"><Placa espera={envia.isPending}>{envia.isPending ? 'Enviando…' : 'Enviar respuesta'}</Placa></div>
    </form>,
    hecho: () => <>
      <h2 tabIndex={-1}>{r!.viene ? `Te espero, ${e.yo!.nombre}` : `Otra vez será, ${e.yo!.nombre}`}</h2>
      <div className="bajada" role="status">
        <p>{r!.viene ? (r!.masNombre ? `Cuento contigo y con ${r!.masNombre}.` : 'Cuento contigo.') : 'Apuntado: esta vez no puedes venir.'}</p>
        {hayCena && <p>{cenaFija && `La cena es ${cenaFija}. `}{{ si: 'A cenar, sí.', no: 'A cenar, no.', segun: 'A cenar, según el plan.' }[r!.cena]}</p>}
      </div>
      {e.cerrado ? <p className="ayuda">El plazo ya está cerrado.</p> : <><button type="button" className="hilo" onClick={() => pasa(() => { setC({ ...r!, con: !!r!.masNombre }); setPaso('viene'); setCambia(true) })}>Cambiar la respuesta</button><p className="ayuda">Puedes hasta el {CUANDO.format(new Date(e.tope))}.</p></>}
    </>,
  }
  return (
    <section ref={seccion} id="respuesta" className="respuesta">
      <div className="recuerda"><div ref={hueco} className="hueco" /><p>{confirmado ? 'Ya no se te olvida nada.' : k && preguntando ? 'El humo se va aclarando.' : 'El humo sigue rojo: falta que digas si vienes.'}</p></div>
      <div className="pantalla">
        <div ref={cuerpo} className="cuerpo" key={vista} data-vista={vista}>{V[vista]()}</div>
        <canvas ref={polvo} className="polvo" aria-hidden="true" />
      </div>
      {preguntando && <div className="pasos">
        <p className="fallo" role="alert">{falta || dice(envia.error)}</p>
        {k > 0 && <button type="button" className="hilo" onClick={vuelve}>Atrás</button>}
        {cambia && <button type="button" className="hilo" onClick={() => pasa(() => { guarda(null); setCambia(false) })}>Dejarla como estaba</button>}
      </div>}
    </section>
  )
}
