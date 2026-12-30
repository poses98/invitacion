'use client'
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { busca } from '@/datos/busca'
import type { Accion, Cena, DatosPanel, Invitado, Modo } from '@/datos/contrato'
import { Datos, useDatos } from '@/datos/Datos'
import { pide } from '@/datos/pide'
import { EditaEvento, local } from './Evento'
import { EditaPrensa } from './Prensa'

const DICE: Record<string, string> = { no: 'Contraseña incorrecta.', sin_panel: 'El panel está cerrado: falta su contraseña en el servidor.', incompleto: 'Al evento le falta algo: nombre, edad de dos cifras, mensaje, sitio y fecha.', muchos: 'Demasiados intentos. Espera un cuarto de hora.', red: 'No hay conexión. No se ha guardado.', repetido: 'Ya hay alguien con ese nombre.', vacio: 'El periódico necesita al menos una noticia con algo escrito.', corta: 'La clave necesita entre 3 y 60 letras.' }
const dice = (e: Error | null) => e && (DICE[e.message] ?? 'No se ha podido guardar. Prueba otra vez.')
const CENA: Record<Cena, string> = { si: 'sí', no: 'no', segun: 'según' }
const FILTROS = { todos: 'Todos', vienen: 'Vienen', cenan: 'Cenan', no: 'No vienen', faltan: 'Faltan' } as const
type Filtro = keyof typeof FILTROS
const pasa: Record<Filtro, (i: Invitado) => boolean> = {
  todos: () => true, vienen: (i) => !!i.respuesta?.viene, cenan: (i) => i.respuesta?.cena === 'si' || i.respuesta?.masCena === 'si', no: (i) => i.respuesta?.viene === false, faltan: (i) => !i.respuesta,
}

function Entrar() {
  const [fallo, setFallo] = useState<Error | null>(null), [espera, setEspera] = useState(false)
  return (
    <form className="panel entra" onSubmit={async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault(); setEspera(true)
      try { await pide('/api/panel/entrar', 'POST', { clave: new FormData(e.currentTarget).get('clave') }); location.reload() } catch (x) { setFallo(x as Error); setEspera(false) }
    }}>
      <h1>Panel</h1>
      <label>Contraseña<input name="clave" type="password" autoComplete="current-password" required /></label>
      <button disabled={espera}>{espera ? 'Entrando…' : 'Entrar'}</button><p role="alert" className="mal">{dice(fallo)}</p>
    </form>
  )
}

function Copia({ texto, children }: { texto: string; children: string }) {
  const [ya, setYa] = useState('')
  return <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(texto); setYa('Copiado') } catch { setYa('No se ha podido copiar') } setTimeout(() => setYa(''), 1800) }}><span role="status">{ya || children}</span></button>
}

function Ficha({ i, haz, espera }: { i: Invitado; haz: (c: Accion) => void; espera: boolean }) {
  const [nombre, setNombre] = useState(i.nombre), [seguro, setSeguro] = useState(''), r = i.respuesta
  useEffect(() => setNombre(i.nombre), [i.nombre])
  const pregunta = (q: string, c: Accion) => () => (seguro === q ? (setSeguro(''), haz(c)) : setSeguro(q))
  return (
    <li>
      <details>
        <summary><b>{i.nombre}{r?.viene && r.masNombre ? ` + ${r.masNombre}` : ''}</b><span data-r={r ? (r.viene ? 'si' : 'no') : ''}>{r ? (r.viene ? 'Viene' : 'No viene') : i.cogido ? 'Ha entrado, sin contestar' : 'Sin contestar'}{r ? ` · cena ${CENA[r.cena]}${r.masNombre ? ` / ${CENA[r.masCena ?? 'segun']}` : ''}` : ''}</span></summary>
        <div className="edita">
          <label>Nombre<input value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} /></label>
          {nombre.trim() !== i.nombre && <button type="button" disabled={espera || !nombre.trim()} onClick={() => haz({ que: 'edita', id: i.id, nombre, masUno: i.masUno })}>Guardar nombre</button>}
          <label className="marca"><input type="checkbox" checked={i.masUno} disabled={espera} onChange={(e) => haz({ que: 'edita', id: i.id, nombre: i.nombre, masUno: e.target.checked })} />Puede traer a alguien</label>
          {i.cogido && <button type="button" disabled={espera} onClick={pregunta('libera', { que: 'libera', id: i.id })}>{seguro === 'libera' ? 'Pulsa otra vez para liberar' : 'Liberar el nombre (no borra su respuesta)'}</button>}
          <button type="button" className="borra" disabled={espera} onClick={pregunta('quita', { que: 'quita', id: i.id })}>{seguro === 'quita' ? 'Pulsa otra vez: se borra con su respuesta' : 'Quitar de la lista'}</button>
        </div>
      </details>
      {r?.mensaje && <p>«{r.mensaje}»</p>}
    </li>
  )
}

function Dentro({ inicial, mapaDe }: { inicial: DatosPanel; mapaDe: number[] }) {
  const caja = useQueryClient(), datos = useDatos(), demo = datos.modo === 'demo'
  const { data: d, error: sin } = useQuery({ queryKey: ['panel'], queryFn: () => datos.panel(), initialData: inicial, refetchInterval: demo ? false : 30000 })
  const m = useMutation({ networkMode: 'always', mutationFn: (c: Accion) => datos.haz(c), onSuccess: (n) => caja.setQueryData(['panel'], n), onError: (e) => { if (e.message === 'panel') location.reload() } })
  const [filtro, setFiltro] = useState<Filtro>('todos'), [texto, setTexto] = useState(''), [todos, setTodos] = useState(false), [nuevos, setNuevos] = useState(''), [web, setWeb] = useState('')
  useEffect(() => setWeb(location.origin), [])
  const a = d.ajustes, [clave, setClave] = useState(a.clave ?? ''), [tope, setTope] = useState(''), [hora, setHora] = useState(a.cena_hora), [sitio, setSitio] = useState(a.cena_sitio)
  useEffect(() => setTope(local(a.tope)), [a.tope])
  const n = useMemo(() => {
    const c = { vienen: 0, cenan: 0, segun: 0, no: 0, faltan: 0 }
    for (const { respuesta: r } of d.invitados) {
      if (!r) { c.faltan++; continue }
      if (r.viene) c.vienen += r.masNombre ? 2 : 1; else c.no++
      for (const x of [r.cena, r.masCena]) { if (x === 'si') c.cenan++; if (x === 'segun') c.segun++ }
    }
    return c
  }, [d.invitados])
  const lista = busca(d.invitados.filter(pasa[filtro]), texto), ve = todos || texto.trim() ? lista : lista.slice(0, 12), faltan = d.invitados.filter(pasa.faltan).map((i) => i.nombre)
  const haz = (c: Accion) => m.mutate(c)
  const csv = () => {
    // El apóstrofo evita que una hoja de cálculo ejecute lo que alguien escriba.
    const q = (t: string) => `"${(/^[=+\-@\t\r]/.test(t) ? "'" : '') + t.replace(/"/g, '""')}"`
    const filas = [['Nombre', 'Viene', 'Cena', 'Acompañante', 'Cena acompañante', 'Mensaje'], ...d.invitados.map(({ nombre, respuesta: r }) => [nombre, r ? (r.viene ? 'sí' : 'no') : 'sin contestar', r ? CENA[r.cena] : '', r?.masNombre ?? '', r?.masCena ? CENA[r.masCena] : '', r?.mensaje ?? ''])]
    const u = URL.createObjectURL(new Blob(['\ufeff' + filas.map((f) => f.map(q).join(';')).join('\r\n')], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: u, download: 'invitados.csv' }).click(); setTimeout(() => URL.revokeObjectURL(u), 1000)
  }
  const conClave = a.clave ? `\nClave: ${a.clave}` : ''
  return (
    <main className="panel">
      {demo && <p className="en-demo">Demo: lo que cambies aquí se queda en tu navegador. <a href="/">Ver la invitación</a><button type="button" onClick={async () => { await datos.reinicia(); location.reload() }}>Empezar de cero</button></p>}
      <h1>{n.vienen} <small>{n.vienen === 1 ? 'viene' : 'vienen'}</small></h1>
      <dl><div><dt>A cenar</dt><dd>{n.cenan}</dd></div><div><dt>Según</dt><dd>{n.segun}</dd></div><div><dt>No vienen</dt><dd>{n.no}</dd></div><div><dt>Faltan</dt><dd>{n.faltan}</dd></div></dl>
      <p role="alert" className="mal">{m.error ? dice(m.error) : sin ? 'Sin conexión: puede que esto no esté al día.' : ''}</p>

      <h2>Lista</h2>
      <div className="filtros" role="group" aria-label="Filtrar">{(Object.keys(FILTROS) as Filtro[]).map((f) => <button key={f} type="button" aria-pressed={f === filtro} onClick={() => setFiltro(f)}>{FILTROS[f]} {d.invitados.filter(pasa[f]).length}</button>)}</div>
      {d.invitados.length > 12 && <label>Buscar<input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>}
      {!d.invitados.length ? <p className="vacio">Aún no hay nadie. Pega aquí abajo la lista de nombres y podrán empezar a contestar.</p> : !lista.length ? <p className="vacio">No hay nadie así.</p> : <ul>{ve.map((i) => <Ficha key={i.id} i={i} haz={haz} espera={m.isPending} />)}</ul>}
      {ve.length < lista.length && <button type="button" onClick={() => setTodos(true)}>Ver los {lista.length}</button>}

      <h2>Añadir nombres</h2>
      <form onSubmit={(e) => { e.preventDefault(); const nombres = nuevos.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean); if (nombres.length) m.mutate({ que: 'anade', nombres }, { onSuccess: () => setNuevos('') }) }}>
        <label>Uno por línea o separados por comas<textarea rows={4} value={nuevos} onChange={(e) => setNuevos(e.target.value)} /></label><button disabled={m.isPending}>Añadir</button>
      </form>

      <h2>Compartir</h2>
      <div className="fila">
        <Copia texto={`Hay algo que se te olvida. Entra aquí: ${web}${conClave}`}>Copiar invitación</Copia>
        {faltan.length > 0 && <Copia texto={`${faltan.join(', ')}: falta que digáis si venís. Es un momento: ${web}${conClave}`}>{`Copiar recordatorio (${faltan.length})`}</Copia>}
        <button type="button" onClick={csv}>Descargar CSV</button>
      </div>

      <h2>Evento</h2>
      <EditaEvento evento={d.evento} mapaDe={mapaDe} espera={m.isPending} guarda={(evento, bien) => m.mutate({ que: 'evento', evento }, { onSuccess: () => { bien(); if (evento.cuando !== d.evento?.cuando) haz({ que: 'ajusta', cambios: { tope: evento.cuando } }) } })} />

      <h2>Periódico</h2>
      <EditaPrensa prensa={d.prensa} espera={m.isPending} guarda={(prensa, bien) => m.mutate({ que: 'prensa', prensa }, { onSuccess: (x) => bien(x.prensa) })} />

      <h2>Cena</h2>
      <form onSubmit={(e) => { e.preventDefault(); haz({ que: 'ajusta', cambios: { cena_hora: hora, cena_sitio: sitio } }) }}>
        <div className="filtros" role="group" aria-label="Estado de la cena">{(['abierta', 'confirmada', 'descartada'] as const).map((c) => <button key={c} type="button" aria-pressed={a.cena === c} disabled={m.isPending} onClick={() => haz({ que: 'ajusta', cambios: { cena: c, cena_hora: hora, cena_sitio: sitio } })}>{{ abierta: 'Por ver', confirmada: 'Hay cena', descartada: 'No hay cena' }[c]}</button>)}</div>
        <label>Hora<input value={hora} maxLength={40} placeholder="22:00" onChange={(e) => setHora(e.target.value)} /></label><label>Sitio<input value={sitio} maxLength={120} onChange={(e) => setSitio(e.target.value)} /></label>
        <button disabled={m.isPending}>Guardar hora y sitio</button>
      </form>

      <h2>Entrada</h2>
      <form onSubmit={(e) => { e.preventDefault(); haz({ que: 'ajusta', cambios: { ...(!demo && { clave: clave.trim() || null }), ...(tope && { tope: new Date(tope).toISOString() }) } }) }}>
        {demo ? <p className="sin-clave">La demo es pública. Con Supabase, aquí se puede poner una clave para entrar.</p> : <><label>Clave para entrar (opcional)<input value={clave} maxLength={60} autoCapitalize="none" autoComplete="off" onChange={(e) => setClave(e.target.value)} /></label>
        <p>{a.clave ? 'Si la cambias, todos tendrán que escribir la nueva. Déjala vacía para quitarla.' : 'Sin clave, cualquiera con el enlace ve la invitación y la lista de nombres.'}</p></>}
        <label>Se puede contestar hasta<input type="datetime-local" value={tope} onChange={(e) => setTope(e.target.value)} /></label>
        <button disabled={m.isPending}>{m.isPending ? 'Guardando…' : 'Guardar'}</button>
      </form>
      {!demo && <button type="button" className="sale" onClick={() => void datos.sale().finally(() => location.reload())}>Cerrar el panel en este móvil</button>}
    </main>
  )
}

/** En la demo no hay servidor que preguntar: lo del navegador sale al montar. */
function Trae({ mapaDe }: { mapaDe: number[] }) {
  const datos = useDatos(), { data } = useQuery({ queryKey: ['panel'], queryFn: () => datos.panel() })
  return data ? <Dentro inicial={data} mapaDe={mapaDe} /> : null
}
export function Panel({ modo, inicial, mapaDe }: { modo: Modo; inicial: DatosPanel | null; mapaDe: number[] }) {
  const [c] = useState(() => new QueryClient())
  if (modo === 'supabase' && !inicial) return <Entrar />
  return <Datos modo={modo}><QueryClientProvider client={c}>{inicial ? <Dentro inicial={inicial} mapaDe={mapaDe} /> : <Trae mapaDe={mapaDe} />}</QueryClientProvider></Datos>
}
