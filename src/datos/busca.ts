const llano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
/** Nombres en los que cada palabra escrita empieza alguna del nombre, sin mirar tildes ni mayúsculas. */
export function busca<T extends { nombre: string }>(l: T[], texto: string): T[] {
  const q = llano(texto).split(/\s+/).filter(Boolean), pega = (n: string) => { const p = llano(n).split(/[\s-]+/); return q.every((x) => p.some((y) => y.startsWith(x))) }
  return q.length ? l.filter((x) => pega(x.nombre)).sort((a, b) => +llano(b.nombre).startsWith(q[0]) - +llano(a.nombre).startsWith(q[0])) : l
}
