/* Caligrafía Charm (OFL) hecha trazos: contorno para la forma y línea central para escribirla
   en el orden de la mano. Unidades: 1000 = 1 em; y crece hacia abajo; y = 0 es la línea base. */
export type Glifo = { d: string; g: number; t: number[][] }
export type Palabra = { t: string; w: number; l: [string, number][] }
export type Pluma = {
  espacio: number; mensaje: Palabra[]; glifos: Record<string, Glifo>
  textos: Record<'cifras' | 'olvida' | 'cumple' | 'deseo', Palabra[]>
}
/** Una letra colocada, con el instante en que empieza a escribirse y lo que tarda. */
export type Letra = { n: string; x: number; y: number; s: number; a: number; d: number }

export const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mez = (a: number, b: number, t: number) => a + (b - a) * t
export const suave = (t: number) => t * t * (3 - 2 * t)
/** Azar determinista. */
export const azar = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7 + 7) * 43758.5453; return v - Math.floor(v) }

export const largo = (t: number[]) => { let l = 0; for (let i = 2; i < t.length; i += 2) l += Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]); return l }

/** Renglones lo más parejos posible. */
export function reparte(w: number[], n: number, esp: number): number[][] {
  // hasta[k][j]: lo que mide el renglón más largo al repartir las j primeras palabras en k renglones.
  const N = w.length, hasta = Array.from({ length: n + 1 }, () => new Array<number>(N + 1).fill(Infinity)), corte = hasta.map((f) => f.map(() => 0))
  hasta[0][0] = 0
  for (let k = 1; k <= n; k++) for (let j = k; j <= N; j++) {
    let a = -esp
    for (let i = j - 1; i >= k - 1; i--) { a += esp + w[i]; const m = Math.max(hasta[k - 1][i], a); if (m < hasta[k][j]) { hasta[k][j] = m; corte[k][j] = i } }
  }
  const ls: number[][] = []
  for (let k = n, j = N; k; j = corte[k--][j]) ls.unshift(Array.from({ length: j - corte[k][j] }, (_, i) => corte[k][j] + i))
  return ls
}

export type Hueco = { x: number; y: number; w: number; h: number; tope: number; paso: number }
/** Coloca palabras en los renglones que las hagan más grandes dentro del hueco. */
export function coloca(P: Pluma, ps: Palabra[], h: Hueco, fijos?: number[][]) {
  let s = 0, ls: number[][] = []
  for (let n = fijos ? fijos.length : 1; n <= (fijos ? fijos.length : ps.length); n++) {
    const l = fijos ?? reparte(ps.map((p) => p.w), n, P.espacio)
    const w = Math.max(...l.map((r) => r.reduce((a, i) => a + ps[i].w + P.espacio, -P.espacio)))
    const e = Math.min(h.tope, h.w / w, h.h / ((n - 1) * h.paso + 1.25))
    if (e > s + 0.01) { s = e; ls = l }
  }
  const letras: Omit<Letra, 'a' | 'd'>[] = []
  ls.forEach((l, k) => {
    let x = h.x
    for (const i of l) { for (const [n, dx] of ps[i].l) if (P.glifos[n].t.length) letras.push({ n, x: x + dx * s, y: h.y + (0.92 + k * h.paso) * s, s }); x += (ps[i].w + P.espacio) * s }
  })
  return { letras, s, alto: ((ls.length - 1) * h.paso + 1.25) * s }
}

/** Reparte el tiempo: más despacio en las letras largas, un respiro al cambiar de palabra o renglón. */
export function ritmo(P: Pluma, ls: Omit<Letra, 'a' | 'd'>[], desde: number, vel: number): { letras: Letra[]; fin: number } {
  let t = desde
  const letras = ls.map((l, i) => {
    const o = ls[i - 1]
    if (o) t += o.y !== l.y ? 0.16 * vel : l.x - o.x > 0.72 * l.s ? 0.06 * vel : 0
    const d = (0.018 + P.glifos[l.n].t.reduce((a, q) => a + largo(q), 0) * 0.000052) * vel
    const r = { ...l, a: t, d }; t += d
    return r
  })
  return { letras, fin: t }
}

const formas = new Map<string, Path2D>()
/** Escribe una letra hasta u (0..1). Devuelve dónde está la punta de la pluma. */
export function escribe(c: CanvasRenderingContext2D, P: Pluma, l: Letra, u: number): [number, number] | null {
  if (u <= 0) return null
  const g = P.glifos[l.n], k = l.s / 1000
  let f = formas.get(l.n)
  if (!f) formas.set(l.n, (f = new Path2D(g.d)))
  c.save(); c.translate(l.x, l.y); c.scale(k, k)
  let punta: [number, number] | null = null
  if (u >= 1) c.fill(f)
  else {
    c.clip(f); c.lineWidth = g.g; c.lineCap = c.lineJoin = 'round'
    let queda = g.t.reduce((a, q) => a + largo(q), 0) * u
    c.beginPath()
    for (const q of g.t) {
      c.moveTo(q[0], q[1])
      for (let i = 2; i < q.length && queda > 0; i += 2) {
        const d = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) || 1e-3, v = Math.min(1, queda / d)
        const x = mez(q[i - 2], q[i], v), y = mez(q[i - 1], q[i + 1], v)
        c.lineTo(x, y); queda -= d; punta = [l.x + x * k, l.y + y * k]
      }
      if (queda <= 0) break
    }
    c.stroke()
  }
  c.restore()
  return punta
}

/** n puntos repartidos por los trazos de unas letras; devuelve [x, y, índice de letra]. */
export function polvo(P: Pluma, ls: Omit<Letra, 'a' | 'd'>[], n: number): [number, number, number][] {
  const tr: { q: number[]; l: Omit<Letra, 'a' | 'd'>; i: number; w: number }[] = []
  ls.forEach((l, i) => P.glifos[l.n].t.forEach((q) => tr.push({ q, l, i, w: (largo(q) + 60) * l.s })))
  const tot = tr.reduce((a, t) => a + t.w, 0), out: [number, number, number][] = []
  let j = 0, ac = 0
  for (let k = 0; k < n; k++) {
    const m = ((k + 0.5) / n) * tot
    while (j < tr.length - 1 && ac + tr[j].w < m) ac += tr[j++].w
    const { q, l, i, w } = tr[j], f = lim((m - ac) / w) * (q.length / 2 - 1), a = Math.min(q.length / 2 - 2, Math.floor(f)), e = l.s / 1000, g = P.glifos[l.n].g * 0.26
    out.push([l.x + (mez(q[a * 2], q[a * 2 + 2], f - a) + (azar(k, 31) - 0.5) * g) * e, l.y + (mez(q[a * 2 + 1], q[a * 2 + 3], f - a) + (azar(k, 32) - 0.5) * g) * e, i])
  }
  return out
}
