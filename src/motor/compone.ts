/* De un evento cualquiera a la caligrafía que lo escribe: junta las letras y se queda solo con las que usa. */
import type { Evento } from '@/datos/contrato'
import type { Glifo, Palabra, Pluma } from './pluma'

/** src/datos/pluma.json: qué glifo es cada letra y cuánto ocupa, y los pares que se juntan o separan. */
export type Letras = { mapa: Record<string, [string, number]>; kern: Record<string, number>; glifos: Record<string, Glifo> }
const seis = (v: number) => Math.round(v * 1e4) / 1e4

export function compone(L: Letras, e: Pick<Evento, 'nombre' | 'edad' | 'mensaje'>): Pluma {
  const usa: Record<string, Glifo> = {}
  const palabra = (t: string): Palabra => {
    let x = 0, antes = ''; const l: Palabra['l'] = []
    // Lo que la fuente no tiene (un emoji, una letra de otro alfabeto) sale sin adornos o no sale.
    for (const c of [...t.normalize('NFC')].map((q) => (L.mapa[q] ? q : q.normalize('NFD')[0])).filter((q) => L.mapa[q])) {
      const [n, w] = L.mapa[c]; x += L.kern[antes + c] ?? 0; l.push([n, seis(x)]); usa[n] = L.glifos[n]; x += w; antes = c
    }
    return { t, w: seis(x), l }
  }
  const varias = (t: string) => t.split(/\s+/).map(palabra).filter((p) => p.l.length)
  const mensaje = varias(e.mensaje)
  return {
    espacio: L.mapa[' '][1], mensaje: mensaje.length ? mensaje : varias('Hola'), glifos: usa,
    textos: { cifras: [...String(e.edad)].map(palabra), olvida: varias('¿Qué se te olvida?'), cumple: ['Es el', 'cumple', `de ${e.nombre}`].map(palabra), deseo: varias('Pide un deseo') },
  }
}
