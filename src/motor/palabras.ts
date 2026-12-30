import { azar, lim, mez, suave } from './pluma'
/* Unas palabras se deshacen en polvo y forman otras. Vale para cualquier texto de la página. */
export type Puntos = [number, number][]

/** Dibuja el texto visible de una caja tal como está en pantalla y saca puntos de su tinta. */
export function puntos(raiz: HTMLElement, n: number): Puntos {
  const o = raiz.getBoundingClientRect(), W = Math.ceil(o.width), H = Math.ceil(o.height)
  if (!W || !H) return []
  const l = document.createElement('canvas'); l.width = W; l.height = H
  const c = l.getContext('2d', { willReadFrequently: true })!, r = document.createRange()
  const pasea = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT)
  for (let t = pasea.nextNode(); t; t = pasea.nextNode()) {
    const padre = t.parentElement!, e = getComputedStyle(padre)
    if (padre.closest('.leido, .placa')) continue
    c.font = `${e.fontStyle} ${e.fontWeight} ${e.fontSize} ${e.fontFamily}`
    const m = c.measureText('x'), sube = m.fontBoundingBoxAscent, alto = sube + m.fontBoundingBoxDescent
    for (const p of (t as Text).data.matchAll(/\S+/g)) {
      r.setStart(t, p.index); r.setEnd(t, p.index + p[0].length)
      const q = r.getBoundingClientRect()
      c.fillText(p[0], q.left - o.left, q.top - o.top + (q.height - alto) / 2 + sube)
    }
  }
  const d = c.getImageData(0, 0, W, H).data, hay: Puntos = []
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 120) hay.push([x, y])
  return hay.length ? Array.from({ length: n }, (_, i) => hay[Math.floor(azar(i, 41) * hay.length)]) : []
}

/** Lleva el polvo de unas palabras a otras; devuelve cómo pararlo. */
export function transforma(l: HTMLCanvasElement, de: Puntos, a: Puntos, dura: number): () => void {
  const c = l.getContext('2d')!, W = l.clientWidth, H = l.clientHeight, dpr = Math.min(2, devicePixelRatio || 1)
  l.width = W * dpr; l.height = H * dpr
  // Emparejados por columnas, el viaje se lee como un barrido y no como un revoltijo.
  const orden = (p: Puntos) => [...p].sort((x, y) => x[0] + x[1] * 0.25 - y[0] - y[1] * 0.25)
  const A = orden(de), B = orden(a), n = Math.min(A.length, B.length)
  let id = 0; const t0 = performance.now()
  const pinta = (ms: number) => {
    const t = (ms - t0) / dura
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H)
    if (t >= 1) return
    for (let i = 0; i < n; i++) {
      const u = suave(lim((t - (i / n) * 0.24 - azar(i, 5) * 0.1) / 0.5)), aire = Math.sin(Math.PI * u), g = azar(i, 6) * 6.28 + u * 3.4, R = (14 + azar(i, 7) * 46) * aire
      const s = 1.3 + aire * 1.1 * azar(i, 8)
      c.globalAlpha = Math.min(1, t * 14 + 0.4) * (1 - lim((t - 0.86) / 0.14)) * (0.55 + 0.45 * azar(i, 9))
      c.fillStyle = aire > 0.5 && i % 5 === 0 ? '#fffaf0' : '#f6e2b0'
      c.fillRect(mez(A[i][0], B[i][0], u) + Math.cos(g) * R, mez(A[i][1], B[i][1], u) + Math.sin(g) * R - aire * 26, s, s)
    }
    id = requestAnimationFrame(pinta)
  }
  id = requestAnimationFrame(pinta)
  return () => { cancelAnimationFrame(id); c.clearRect(0, 0, l.width, l.height) }
}
