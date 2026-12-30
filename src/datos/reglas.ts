/* Las reglas de los datos, las mismas en los dos modos: qué se acepta y con qué forma. */
import type { Accion, CambioAjustes, Cena, Contesta, Evento, Medio, Noticia, Prensa } from './contrato'

export const TOPE = { nombre: 40, mensaje: 500, cabecera: 40, faldon: 30, entrada: 40, titular: 160, texto: 2000, pie: 160, noticias: 12, portada: 110, sitio: 60, calle: 120, ciudad: 60, que: 30, secreto: 200, cenaHora: 40, cenaSitio: 120, clave: 60 }
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const CENA = ['si', 'no', 'segun']
type Objeto = Record<string, unknown>
const objeto = (x: unknown): Objeto | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Objeto) : null)
const texto = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const fecha = (v: unknown) => { const d = typeof v === 'string' ? new Date(v) : null; return d && !isNaN(+d) ? d.toISOString() : null }

function medio(v: unknown): Medio | null {
  const m = objeto(v), an = Number(m?.an), al = Number(m?.al)
  // Los de serie de la demo llevan nombre; los subidos, un UUID.
  if (!m || (m.tipo !== 'foto' && m.tipo !== 'video') || typeof m.id !== 'string' || !(UUID.test(m.id) || /^demo-[a-z]{1,20}$/.test(m.id))) return null
  return an > 0 && al > 0 && an <= 4000 && al <= 4000 ? { tipo: m.tipo, id: m.id, an, al } : null
}

/** Deja solo lo que tiene la forma buena; null si no queda ninguna noticia. */
export function limpiaPrensa(x: unknown): Prensa | null {
  const o = objeto(x)
  if (!o || !Array.isArray(o.noticias)) return null
  const noticias = o.noticias.slice(0, TOPE.noticias).map(objeto).filter((n) => n !== null).map((n, i): Noticia => ({
    id: typeof n.id === 'string' && /^[a-z0-9-]{1,40}$/.test(n.id) ? n.id : `n${i}`, entrada: texto(n.entrada, TOPE.entrada), titular: texto(n.titular, TOPE.titular), texto: texto(n.texto, TOPE.texto),
    medio: medio(n.medio), pie: texto(n.pie, TOPE.pie), recuadro: n.recuadro === true,
  })).filter((n) => n.entrada || n.titular || n.texto || n.medio)
  if (!noticias.length) return null
  const f = Array.isArray(o.faldon) ? o.faldon : []
  return { cabecera: texto(o.cabecera, TOPE.cabecera) || 'El Periódico', faldon: [0, 1, 2].map((i) => texto(f[i], TOPE.faldon)), noticias }
}

/** null si falta lo imprescindible: de quién es, cuántos cumple, qué dice, dónde y cuándo. */
export function limpiaEvento(x: unknown): Evento | null {
  const o = objeto(x), s = objeto(o?.secreto), cuando = fecha(o?.cuando), edad = Number(o?.edad)
  if (!o || !cuando || !Number.isInteger(edad) || edad < 10 || edad > 99) return null
  const nombre = texto(o.nombre, TOPE.nombre), mensaje = texto(o.mensaje, TOPE.portada).replace(/\s+/g, ' '), sitio = texto(o.sitio, TOPE.sitio)
  if (!nombre || !mensaje || !sitio) return null
  let zona = 'Europe/Madrid'
  try { zona = new Intl.DateTimeFormat('es-ES', { timeZone: texto(o.zona, 60) || zona }).resolvedOptions().timeZone } catch {}
  const l = Array.isArray(o.lugar) ? o.lugar.map(Number) : [], lugar: Evento['lugar'] = l.length === 2 && Math.abs(l[0]) <= 90 && Math.abs(l[1]) <= 180 ? [l[0], l[1]] : null
  return { nombre, edad, mensaje, sitio, cuando, zona, lugar, que: texto(o.que, TOPE.que) || 'La celebración', calle: texto(o.calle, TOPE.calle), ciudad: texto(o.ciudad, TOPE.ciudad), secreto: { texto: texto(s?.texto, TOPE.secreto), medio: medio(s?.medio) } }
}

export function limpiaRespuesta(x: unknown): Contesta | null {
  const o = objeto(x)
  if (!o || typeof o.viene !== 'boolean' || !CENA.includes(o.cena as string)) return null
  const masNombre = texto(o.masNombre, TOPE.nombre)
  return { viene: o.viene, cena: o.cena as Cena, masNombre, masCena: masNombre ? (CENA.includes(o.masCena as string) ? (o.masCena as Cena) : 'segun') : null, mensaje: texto(o.mensaje, TOPE.mensaje) }
}

/** Comprueba lo que manda el panel. Un código corto si no vale. */
export function limpiaAccion(x: unknown): Accion | string {
  const c = objeto(x); if (!c) return 'mal'
  const id = texto(c.id, 60)
  switch (c.que) {
    case 'anade': return Array.isArray(c.nombres) ? { que: 'anade', nombres: c.nombres.map((n) => texto(n, 200).replace(/\s+/g, ' ').slice(0, TOPE.nombre).trim()).filter(Boolean).slice(0, 200) } : 'mal'
    case 'edita': { const nombre = texto(c.nombre, TOPE.nombre); return UUID.test(id) && nombre ? { que: 'edita', id, nombre, masUno: c.masUno === true } : 'mal' }
    case 'quita': case 'libera': return UUID.test(id) ? { que: c.que, id } : 'mal'
    case 'evento': { const evento = limpiaEvento(c.evento); return evento ? { que: 'evento', evento } : 'incompleto' }
    case 'prensa': { if (c.prensa === null) return { que: 'prensa', prensa: null }; const prensa = limpiaPrensa(c.prensa); return prensa ? { que: 'prensa', prensa } : 'vacio' }
    case 'ajusta': {
      const o = objeto(c.cambios), r: CambioAjustes = {}; if (!o) return 'mal'
      if (o.clave === null || o.clave === '') r.clave = null
      else if (o.clave !== undefined) { const k = texto(o.clave, 200); if (k.replace(/\s/g, '').length < 3 || k.length > TOPE.clave) return 'corta'; r.clave = k }
      if (o.tope !== undefined) { const t = fecha(o.tope); if (!t) return 'mal'; r.tope = t }
      if (o.cena === 'abierta' || o.cena === 'confirmada' || o.cena === 'descartada') r.cena = o.cena
      if (typeof o.cena_hora === 'string') r.cena_hora = texto(o.cena_hora, TOPE.cenaHora)
      if (typeof o.cena_sitio === 'string') r.cena_sitio = texto(o.cena_sitio, TOPE.cenaSitio)
      return { que: 'ajusta', cambios: r }
    }
    default: return 'mal'
  }
}

/** Las fotos y vídeos que salen en algún sitio. */
export const mediosDe = (d: { evento: Evento | null; prensa: Prensa | null }) => new Set([d.evento?.secreto.medio, ...(d.prensa?.noticias ?? []).map((n) => n.medio)].flatMap((m) => (m ? [m.id] : [])))
/** «Sábado 2 de enero, 19:30», en la hora del sitio. */
export function cuandoEs(e: Pick<Evento, 'cuando' | 'zona'>) {
  const p = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...o, timeZone: e.zona }).format(new Date(e.cuando))
  const d = `${p({ weekday: 'long' })} ${p({ day: 'numeric', month: 'long' })}, ${p({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`
  return d[0].toUpperCase() + d.slice(1)
}
export const direccion = (e: Evento) => [e.calle, e.ciudad].filter(Boolean).join(', ')
