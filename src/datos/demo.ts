/* Proveedor Demo: todo ocurre en este navegador. No hace ninguna petición. */
import type { Ajustes, Estado, Evento, Invitacion, Invitado, Prensa, Proveedor } from './contrato'
import { limpiaAccion, limpiaEvento, limpiaPrensa, limpiaRespuesta, mediosDe } from './reglas'
import { eventoDemo, invitadosDemo, PRENSA_DEMO } from './semilla'

type Base = { v: 1; evento: Evento; prensa: Prensa | null; ajustes: Omit<Ajustes, 'cerrado'>; invitados: Invitado[]; yo: string | null }
const LLAVE = 'invitacion-demo', CAJON = 'invitacion-demo'

const nueva = (ahora: Date): Base => {
  const evento = eventoDemo(ahora)
  return { v: 1, evento, prensa: PRENSA_DEMO, ajustes: { clave: null, tope: evento.cuando, cena: 'abierta', cena_hora: '', cena_sitio: '' }, invitados: invitadosDemo(ahora), yo: null }
}
const cerrado = (b: Base) => Date.now() >= +new Date(b.ajustes.tope)
function estadoDe(b: Base): Estado {
  const i = b.invitados.find((x) => x.id === b.yo), { tope, cena, cena_hora, cena_sitio } = b.ajustes
  return {
    yo: i ? { nombre: i.nombre, masUno: i.masUno, respuesta: i.respuesta && limpiaRespuesta(i.respuesta) } : null,
    libres: i ? [] : b.invitados.filter((x) => !x.cogido).map(({ id, nombre }) => ({ id, nombre })), tope, cerrado: cerrado(b), cena: { estado: cena, hora: cena_hora, sitio: cena_sitio },
  }
}
const todo = (b: Base): Invitacion => ({ evento: b.evento, prensa: b.prensa, estado: estadoDe(b) })
/** Lo que pinta el servidor antes de saber qué hay guardado en el navegador. */
export const invitacionDemo = () => todo(nueva(new Date()))

/* Las fotos y vídeos no caben en localStorage: van a IndexedDB, también solo aquí. */
const hecho = <T>(r: IDBRequest<T>) => new Promise<T>((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error) })
async function cajon<T>(como: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const a = indexedDB.open(CAJON, 1); a.onupgradeneeded = () => a.result.createObjectStore('medios')
  const db = await hecho(a)
  try { return await hecho(f(db.transaction('medios', como).objectStore('medios'))) } finally { db.close() }
}

export function proveedorDemo(): Proveedor {
  let memoria: Base | null = null
  const urls = new Map<string, Promise<string>>()
  const lee = (): Base | null => {
    try {
      const b = JSON.parse(localStorage.getItem(LLAVE) ?? 'null') as Base | null
      if (b?.v === 1 && Array.isArray(b.invitados) && limpiaEvento(b.evento)) return { ...b, prensa: limpiaPrensa(b.prensa) }
    } catch {}
    return memoria
  }
  const base = () => lee() ?? nueva(new Date())
  // Sin sitio o en privado, la demo sigue funcionando hasta que se cierre la pestaña.
  const guarda = (b: Base) => { memoria = b; try { localStorage.setItem(LLAVE, JSON.stringify(b)) } catch {} }
  const mio = (b: Base) => b.invitados.find((x) => x.id === b.yo)
  const panel = (b: Base) => ({ ajustes: { ...b.ajustes, cerrado: cerrado(b) }, invitados: [...b.invitados].sort((x, y) => x.nombre.localeCompare(y.nombre, 'es')), evento: b.evento, prensa: b.prensa })
  const repetido = (b: Base, n: string, id = '') => b.invitados.some((x) => x.id !== id && x.nombre.toLowerCase() === n.toLowerCase())

  return {
    modo: 'demo',
    guardado() { const b = lee(); return b && todo(b) },
    async estado() { return estadoDe(base()) },
    async reserva(id) {
      const b = base(), i = b.invitados.find((x) => x.id === id)
      if (cerrado(b)) throw new Error('cerrado')
      if (mio(b)) throw new Error('ya_tienes')
      if (!i || i.cogido) throw new Error('cogido')
      i.cogido = true; b.yo = id; guarda(b); return estadoDe(b)
    },
    async responde(x) {
      const b = base(), i = mio(b), r = limpiaRespuesta(x)
      if (!i) throw new Error('sin_nombre')
      if (cerrado(b)) throw new Error('cerrado')
      if (!r) throw new Error('mal')
      i.respuesta = { ...r, ...(!i.masUno && { masNombre: '', masCena: null }), cambiado: new Date().toISOString() }; guarda(b); return estadoDe(b)
    },
    async panel() { return panel(base()) },
    async haz(x) {
      const a = limpiaAccion(x), b = base(), antes = mediosDe(b)
      if (typeof a === 'string') throw new Error(a)
      const i = 'id' in a ? b.invitados.find((y) => y.id === a.id) : undefined
      if (a.que === 'anade') { for (const nombre of a.nombres) if (!repetido(b, nombre)) b.invitados.push({ id: crypto.randomUUID(), nombre, masUno: true, cogido: false, respuesta: null }) }
      else if (a.que === 'edita') {
        if (!i) throw new Error('no_existe')
        if (repetido(b, a.nombre, a.id)) throw new Error('repetido')
        i.nombre = a.nombre; i.masUno = a.masUno; if (!a.masUno && i.respuesta) Object.assign(i.respuesta, { masNombre: '', masCena: null })
      }
      else if (a.que === 'quita') { b.invitados = b.invitados.filter((y) => y !== i); if (b.yo === a.id) b.yo = null }
      else if (a.que === 'libera') { if (i) i.cogido = false; if (b.yo === a.id) b.yo = null }
      else if (a.que === 'ajusta') b.ajustes = { ...b.ajustes, ...a.cambios, clave: null }
      else if (a.que === 'evento') b.evento = a.evento
      else b.prensa = a.prensa
      guarda(b)
      if (a.que === 'evento' || a.que === 'prensa') {
        // Se tira lo que se acaba de quitar.
        const usa = mediosDe(b)
        try { for (const id of antes) if (!usa.has(id)) for (const que of ['foto', 'video']) await cajon('readwrite', (s) => s.delete(`${id}.${que}`)) } catch {}
      }
      return panel(b)
    },
    async sale() {},
    async sube(foto, video) {
      const id = crypto.randomUUID()
      await cajon('readwrite', (s) => s.put(foto, `${id}.foto`)); if (video) await cajon('readwrite', (s) => s.put(video, `${id}.video`))
      return id
    },
    medio(id, que) {
      if (id.startsWith('demo-')) return `/demo/${id.slice(5)}.${que === 'foto' ? 'webp' : 'mp4'}`
      const k = `${id}.${que}`; let u = urls.get(k)
      if (!u) urls.set(k, (u = cajon('readonly', (s) => s.get(k)).then((b) => (b ? URL.createObjectURL(b as Blob) : ''), () => '')))
      return u
    },
    async reinicia() {
      memoria = null
      try { localStorage.removeItem(LLAVE); localStorage.removeItem('borrador') } catch {}
      try { await cajon('readwrite', (s) => s.clear()) } catch {}
    },
  }
}
