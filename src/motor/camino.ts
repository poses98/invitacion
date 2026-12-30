/* La ruta a pie se calcula aquí, en el móvil: la ubicación no se manda a ningún sitio. */
export type Calles = { nudos: number[]; aristas: number[][]; rio: number[][] }
export type Punto = [number, number]
export type Camino = { ruta: Punto[]; metros: number; vuela: boolean; calles: string; mayores: string; rio: string }
/** Dónde está el (0, 0) del dibujo, cuántas unidades hay por grado y cuántos metros por unidad. */
export type Origen = { lo: number; la: number; kx: number; ky: number; metro: number }

const traza = (c: Calles, a: number[]): Punto[] => {
  let x = c.nudos[2 * a[0]], y = c.nudos[2 * a[0] + 1]; const p: Punto[] = [[x, y]]
  for (let i = 3; i < a.length; i += 2) p.push([(x += a[i]), (y += a[i + 1])])
  p.push([c.nudos[2 * a[1]], c.nudos[2 * a[1] + 1]]); return p
}
const mide = (p: Punto[]) => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s }
const linea = (p: Punto[]) => 'M' + p.map((q) => q.join(' ')).join('L')

/** El sitio de una calle más cercano a un punto, con lo que hay de él a cada extremo de la calle. */
function pega(ls: Punto[][], q: Punto) {
  let m = { lejos: Infinity, i: 0, antes: [] as Punto[], luego: [] as Punto[] }
  ls.forEach((p, i) => { for (let k = 1; k < p.length; k++) {
    const [x0, y0] = p[k - 1], dx = p[k][0] - x0, dy = p[k][1] - y0, t = Math.max(0, Math.min(1, ((q[0] - x0) * dx + (q[1] - y0) * dy) / (dx * dx + dy * dy || 1))), z: Punto = [x0 + dx * t, y0 + dy * t], l = Math.hypot(z[0] - q[0], z[1] - q[1])
    if (l < m.lejos) m = { lejos: l, i, antes: [z, ...p.slice(0, k).reverse()], luego: [z, ...p.slice(k)] }
  } })
  return m
}

export function camino(c: Calles, o: Origen, lat: number, lon: number, fin: Punto): Camino {
  const METRO = o.metro, LA0 = o.la - fin[1] / o.ky, LO0 = o.lo + fin[0] / o.kx
  const yo: Punto = [(lon - o.lo) * o.kx, (o.la - lat) * o.ky], ls = c.aristas.map((a) => traza(c, a)), A = pega(ls, yo), B = pega(ls, fin)
  const recto = Math.hypot(yo[0] - fin[0], yo[1] - fin[1])
  if (A.lejos * METRO > 500) {
    // Demasiado lejos para ir andando: en escoba, desde su lado del mapa y con un poco de curva.
    const r = Math.PI / 180, h = Math.sin(((lat - LA0) * r) / 2) ** 2 + Math.cos(lat * r) * Math.cos(LA0 * r) * Math.sin(((lon - LO0) * r) / 2) ** 2
    const l = Math.min(recto, 520), u = [(yo[0] - fin[0]) / recto, (yo[1] - fin[1]) / recto], ruta = Array.from({ length: 41 }, (_, i): Punto => { const t = 1 - i / 40, s = Math.sin(t * Math.PI * 1.5) * l * 0.09; return [fin[0] + u[0] * l * t - u[1] * s, fin[1] + u[1] * l * t + u[0] * s] })
    return { ruta, metros: 12742000 * Math.asin(Math.sqrt(h)), vuela: true, calles: '', mayores: '', rio: '' }
  }
  let ruta: Punto[] = recto * METRO < 25 ? [yo, fin] : []
  if (!ruta.length) {
    const n = c.nudos.length / 2, ve: number[][] = Array.from({ length: n }, () => []), largo = ls.map(mide)
    c.aristas.forEach(([a, b], i) => { ve[a].push(i); ve[b].push(i) })
    const D = new Float64Array(n).fill(Infinity), de = new Int32Array(n).fill(-1), monton: [number, number][] = []
    const mete = (d: number, v: number) => { let i = monton.push([d, v]) - 1; for (; i && monton[(i - 1) >> 1][0] > monton[i][0]; i = (i - 1) >> 1) [monton[i], monton[(i - 1) >> 1]] = [monton[(i - 1) >> 1], monton[i]] }
    const saca = () => { const r = monton[0], z = monton.pop()!; if (monton.length) { monton[0] = z; for (let i = 0; ;) { let h = 2 * i + 1; if (h >= monton.length) break; if (h + 1 < monton.length && monton[h + 1][0] < monton[h][0]) h++; if (monton[i][0] <= monton[h][0]) break; [monton[i], monton[h]] = [monton[h], monton[i]]; i = h } } return r }
    const [a0, a1] = c.aristas[A.i], [b0, b1] = c.aristas[B.i]
    for (const [v, p] of [[a0, A.antes], [a1, A.luego]] as const) { const d = mide(p); if (d < D[v]) { D[v] = d; mete(d, v) } }
    const cola0 = mide(B.antes), cola1 = mide(B.luego); let mejor = Infinity, ultimo = -1
    while (monton.length) {
      const [d, v] = saca(); if (d >= mejor) break; if (d > D[v]) continue
      if (v === b0 && d + cola0 < mejor) { mejor = d + cola0; ultimo = v } if (v === b1 && d + cola1 < mejor) { mejor = d + cola1; ultimo = v }
      for (const i of ve[v]) { const w = c.aristas[i][0] === v ? c.aristas[i][1] : c.aristas[i][0], e = d + largo[i]; if (e < D[w]) { D[w] = e; de[w] = i; mete(e, w) } }
    }
    const tramos: Punto[][] = [[...(ultimo === b0 ? B.antes : B.luego)].reverse()]; let v = ultimo
    while (de[v] >= 0) { const i = de[v], alReves = c.aristas[i][0] === v; tramos.unshift(alReves ? [...ls[i]].reverse() : ls[i]); v = alReves ? c.aristas[i][1] : c.aristas[i][0] }
    tramos.unshift(v === a0 && (v !== a1 || mide(A.antes) < mide(A.luego)) ? A.antes : A.luego); ruta = [...tramos.flat(), fin]
    // En la misma calle no hace falta ir a la esquina.
    if (A.i === B.i && recto * 1.3 < mide(ruta)) ruta = [A.antes[0], fin]
  }
  ruta = ruta.filter((p, i) => !i || Math.hypot(p[0] - ruta[i - 1][0], p[1] - ruta[i - 1][1]) > 0.3)
  // Solo se dibujan las calles de alrededor, y ninguna que ya esté en el mapa del centro.
  const pasos = ruta.filter((_, i) => i % 4 === 0), centro = (p: Punto) => p[0] > -415 && p[0] < 1265 && p[1] > -135 && p[1] < 1255
  const calles: string[] = [], mayores: string[] = []
  ls.forEach((p, i) => { const m = p[p.length >> 1]; if (p.every(centro)) return; const g = c.aristas[i][2], R = g ? 1500 : 600; if (pasos.some((q) => Math.abs(q[0] - m[0]) < R && Math.abs(q[1] - m[1]) < R)) (g ? mayores : calles).push(linea(p)) })
  const rio = c.rio.map((r) => { const p: Punto[] = []; for (let i = 0; i < r.length; i += 2) p.push([r[i], r[i + 1]]); return linea(p) }).join('')
  return { ruta, metros: mide(ruta) * METRO, vuela: false, calles: calles.join(''), mayores: mayores.join(''), rio }
}
