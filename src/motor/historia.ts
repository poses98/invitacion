import { cielo as abreCielo, type Mota, type Vela } from './cielo'
import { azar, coloca, escribe, lim, mez, polvo, ritmo, suave, type Letra, type Pluma } from './pluma'

export type Aviso = { escrito: boolean; escena: number; llena: boolean; encendidas: number }
export type Historia = {
  sacude: (f: number, x?: number, y?: number) => void
  inclina: (x: number) => void
  llena: () => void
  /** De 0 (humo rojo) a 1 (blanco): se va aclarando al contestar. */
  aclara: (cuanto: number) => void
  enciende: (i: number) => void
  sopla: (f: number, dir?: number) => void
  apaga: () => void
  roza: (x: number, y: number, vx: number) => void
  para: () => void
}
const QUEDA = 0.16
/* Entre la bola y las velas la historia espera aquí mientras pasa el resto de la página. */
const ESPERA = 1 + QUEDA + 0.42 * (0.95 - QUEDA)

export function arranca(o: {
  seccion: HTMLElement; escenario: HTMLElement; lienzo: HTMLCanvasElement; tinta: HTMLCanvasElement; carga: HTMLElement
  contenido: HTMLElement; hueco: HTMLElement; toque: HTMLElement; velas: HTMLElement[]; pluma: Pluma; avisa: (a: Aviso) => void
}): Historia {
  const { seccion, escenario, tinta, carga, pluma: P } = o
  const quieto = matchMedia('(prefers-reduced-motion: reduce)')
  const G = abreCielo(o.lienzo), c = tinta.getContext('2d')!
  if (!G) escenario.dataset.sinGl = ''
  let W = 0, H = 0, LV = 0, dpr = 1
  type Plano = ReturnType<typeof traza>
  let M: Plano

  function traza() {
    const ancha = W > H * 1.05, mar = Math.max(24, W * 0.065), arriba = ancha ? 0 : 62 // en vertical, el atajo ocupa la primera franja
    const men = coloca(P, P.mensaje, { x: mar, y: Math.max(H * 0.035, arriba), w: W - mar * 1.7, h: H * (ancha ? 0.74 : 0.8) - arriba * 0.9, tope: ancha ? H * 0.158 : W * 0.215, paso: ancha ? 1.08 : 1.02 })
    const escrito = ritmo(P, men.letras, 1.15, 1)
    const cab = (ps: typeof P.mensaje, f: number[][], y = H * (ancha ? 0.13 : 0.03)) => coloca(P, ps, { x: mar, y, w: ancha ? W * 0.36 : W - mar * 1.8, h: H, tope: ancha ? H * 0.16 : Math.min(W * 0.2, H * 0.105), paso: 0.98 }, f)
    const olvida = cab(P.textos.olvida, [[0, 1, 2], [3]], ancha ? undefined : arriba), deseo = cab(P.textos.deseo, [[0, 1], [2]])
    const techo = Math.max(H * 0.03, arriba) + olvida.alto, PIE = 150, hueco = H - techo - PIE
    const R = ancha ? Math.min(W * 0.24, H * 0.35) : Math.min(W * 0.41, hueco * 0.45)
    const bola = ancha ? { x: W * 0.69, y: H * 0.45, R } : { x: W * 0.52, y: techo + hueco * 0.5, R }
    const fr = coloca(P, P.textos.cumple, { x: 0, y: 0, w: R * 1.22, h: R * 1.5, tope: R, paso: 0.98 }, [[0], [1], [2]])
    // Cada renglón de la frase, centrado en el cristal.
    const anchos = P.textos.cumple.map((p) => p.w * fr.s); let k = 0
    const cumple = P.textos.cumple.flatMap((p, r) => p.l.filter(([n]) => P.glifos[n].t.length).map(() => { const l = fr.letras[k++]; return { ...l, x: l.x - anchos[r] / 2, y: l.y - fr.alto * 0.63 } }))
    const S = ancha ? Math.min(W * 0.21, H * 0.44) : Math.min(W * 0.47, hueco * 0.52), my = ancha ? H * 0.52 : techo + hueco * 0.62
    const sitios = [{ x: (ancha ? W * 0.68 : W * 0.5) - S * 0.5, y: my }, { x: (ancha ? W * 0.68 : W * 0.5) + S * 0.5, y: my + S * 0.09 }]

    const caja = carga.querySelector('svg')!.getBoundingClientRect(), e = escenario.getBoundingClientRect()
    const vb = carga.querySelector('svg')!.viewBox.baseVal, kc = (caja.width / vb.width) * 1000
    const cif = P.textos.cifras, lc = cif.map((p, i) => ({ n: p.l[0][0], x: caja.left - e.left + (i ? cif[0].w * kc : 0) - (vb.x / 1000) * kc, y: caja.top - e.top - (vb.y / 1000) * kc, s: kc }))
    const n = ancha ? 3200 : 2300
    const de = polvo(P, lc, n).sort((a, b) => a[1] - b[1]), a = polvo(P, escrito.letras, n)
    const ult = escrito.letras[escrito.letras.length - 1], fin: [number, number] = [ult.x + ult.s * 0.12, ult.y - ult.s * 0.04]
    const lejos = escrito.letras.map((l) => Math.hypot(l.x - fin[0], l.y - fin[1])), max = Math.max(...lejos)
    const orden = lejos.map((l) => l / max)
    const motas: Mota[] = a.map(([x, y, i], j) => ({ de: [de[j][0], de[j][1]], a: [x, y], t: escrito.letras[i].a + escrito.letras[i].d * 0.5, orden: orden[i] }))
    return { ancha, mar, escrito, orden, fin, motas, bola, sitios, S, olvida: ritmo(P, olvida.letras, 0, 1), deseo: ritmo(P, deseo.letras, 0, 1), cumple: ritmo(P, cumple, 0, 1), bajoTit: techo }
  }

  /* Velas: cuerpos que flotan, con muelle a su sitio, balanceo y choque entre ellas. */
  const cera = [0, 1].map(() => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, viva: 0, encendida: false, aire: 0, vaire: 0, desde: 99, dano: 0 }))
  let incl = 0, viento = 0, soplo = 0

  function mide() {
    W = document.documentElement.clientWidth; H = innerHeight; dpr = Math.min(2, devicePixelRatio || 1)
    const s = document.createElement('div'); s.style.cssText = 'position:fixed;top:0;height:100lvh;visibility:hidden'; document.body.append(s)
    LV = Math.max(H, s.offsetHeight); s.remove()
    escenario.style.height = `${LV}px`; seccion.style.setProperty('--h', `${H}px`); seccion.style.setProperty('--lv', `${LV}px`)
    M = traza()
    tinta.width = Math.round(W * dpr); tinta.height = Math.round(LV * dpr)
    G?.mide(W, LV, Math.min(dpr, 1.6)); G?.polvo(M.motas, M.ancha ? 90 : 50, azar)
    const { x, y, R } = M.bola
    Object.assign(o.toque.style, { left: `${x - R}px`, top: `${y - R}px`, width: `${2 * R}px`, height: `${2 * R}px` })
    M.sitios.forEach((q, i) => { Object.assign(o.velas[i].style, { left: `${q.x - M.S * 0.48}px`, top: `${q.y - M.S * 0.9}px`, width: `${M.S * 0.96}px`, height: `${M.S * 1.45}px` }) })
    for (const [n, v] of [['margen', M.mar], ['alto', H], ['bajo-titular', M.bajoTit]] as const) escenario.style.setProperty(`--${n}`, `${v}px`)
  }

  const PRISA = 2 // velocidad a la que se escribe el mensaje
  let cerca = false, cuadro = 0, P0 = 0, antes = 0, pedido = 0, reloj = 0, e = 0
  let humo = 0, blanco = 0, quiereBlanco = 0, frase = 0, quiereLlena = false, giro = 0, vgiro = 0, dx = 0, dy = 0, vx = 0, vy = 0
  let ultimo: Aviso = { escrito: false, escena: -1, llena: false, encendidas: 0 }
  const meta = () => {
    const y = -seccion.getBoundingClientRect().top, s = o.contenido.getBoundingClientRect()
    if (s.bottom < H * 0.75) return mez(ESPERA, 2, lim((H * 0.75 - s.bottom) / (H * 1.1)))
    return s.top < H ? mez(1, ESPERA, lim((H - s.top) / (H * 0.7))) : lim(y / (H * 1.7))
  }
  const tramo = (k: number) => { const b = lim((P0 - k - QUEDA) / (0.95 - QUEDA)); return !quieto.matches ? b : k && b > 0.2 && b < 0.6 ? 0.42 : Math.round(b) }

  const ORO = [246, 226, 176], BLANCO = [255, 252, 240]
  const color = (calor: number, a: number) => `rgba(${ORO.map((v, i) => Math.round(mez(v, BLANCO[i], calor))).join()},${a.toFixed(3)})`
  function grupo(ls: Letra[], t: number, alfa: number, cx = 0, cy = 0, tinta = 0) {
    if (alfa <= 0.004) return
    c.save(); c.translate(cx, cy)
    for (const l of ls) { const u = (t - l.a) / l.d; if (u <= 0) break; c.fillStyle = c.strokeStyle = tinta > 0.5 ? `rgba(18,58,58,${alfa.toFixed(3)})` : color(Math.exp(-Math.max(0, t - l.a - l.d) * 3), alfa); escribe(c, P, l, u) }
    c.restore()
  }

  function pinta() {
    const q = tramo(0), q2 = tramo(1); cerca = false
    let punta: [number, number, number] = [0, 0, 0]
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, LV)
    if (q < 0.7) M.escrito.letras.forEach((l, i) => {
      const u = (e - l.a) / l.d, al = 1 - lim((q - M.orden[i] * 0.34) / 0.13)
      if (u <= 0 || al <= 0) return
      c.fillStyle = c.strokeStyle = color(Math.exp(-Math.max(0, e - l.a - l.d) * 2.2), al)
      const p = escribe(c, P, l, u)
      if (p) punta = [p[0], p[1], 1]
    })
    if (e >= M.escrito.fin && q < 0.35) punta = [M.fin[0], M.fin[1], (0.5 + 0.12 * Math.sin(reloj * 2.3)) * (1 - lim(q / 0.3))]
    else if (e < M.escrito.letras[0].a && e > 0.75) punta = [M.escrito.letras[0].x, M.escrito.letras[0].y - M.escrito.letras[0].s * 0.6, lim((e - 0.75) / 0.4)]
    const fuera = lim(q2 / 0.2)
    grupo(M.olvida.letras, lim((q - 0.56) / 0.4) * M.olvida.fin * 1.02, 1 - fuera)
    grupo(M.deseo.letras, lim((q2 - 0.56) / 0.4) * M.deseo.fin * 1.02, 1)
    // La bola nace del punto final; al irse, se recoge en una chispa entre las dos velas.
    const s = suave(lim((q - 0.14) / 0.7)), v = suave(lim((q2 - 0.08) / 0.3)), B = M.bola
    const mx = (M.sitios[0].x + M.sitios[1].x) / 2, my = M.sitios[0].y - M.S * 0.4
    const flota = quieto.matches ? 0 : Math.sin(reloj * 0.9) * B.R * 0.022
    const b: [number, number, number] = [mez(mez(M.fin[0], B.x, s) - Math.sin(Math.PI * s) * W * 0.06, mx, v) + dx, mez(mez(M.fin[1], B.y, s), my, v) + dy + flota * s, Math.max(1.5, mez(mez(3, B.R, s), 3, v))]
    grupo(M.cumple.letras, frase * M.cumple.fin * 1.05, (1 - fuera) * lim((s - 0.7) / 0.25), b[0], b[1], blanco)
    const sale = suave(lim((q2 - 0.42) / 0.42))
    const velas: Vela[] = cera.map((k, i) => ({ x: M.sitios[i].x + k.x, y: M.sitios[i].y + k.y + (1 - sale) * M.S * 0.5, S: M.S, a: k.a, viva: k.viva, aire: k.aire, desde: k.desde }))
    let nace = lim((q - 0.13) / 0.2) * (1 - lim((q2 - 0.3) / 0.12))
    // En «¿Quién eres?» la bola vuelve, pequeña, al hueco que le deja la página.
    if (P0 > 1.3) {
      const h = o.hueco.getBoundingClientRect()
      if (h.width && h.bottom > -20 && h.top < H + 20) {
        const g = quieto.matches ? 1 : suave(lim((H - h.top) / (H * 0.3)))
        b[0] = h.left + h.width / 2 + dx * 0.3; b[1] = h.top + h.height / 2 + dy * 0.3 + flota * 0.6; b[2] = Math.max(2, h.width * 0.5 * g); nace = g; cerca = true
      }
    }
    G?.pinta({ t: reloj, e, q, bola: b, humo, blanco, frase: lim(frase * 2) * (1 - fuera), tilt: [dx / B.R * 0.9 + incl * 0.25, dy / B.R * 0.6], giro, punta, nace, motas: 1 - lim(q2 / 0.4), sale, velas })
    if (!G) escenario.style.setProperty('--humo', String(humo))
    const a: Aviso = { escrito: e >= M.escrito.fin, escena: q2 > 0.8 ? 2 : q2 > 0.1 ? 1.5 : q > 0.8 ? 1 : q > 0.1 ? 0.5 : 0, llena: frase > 0.7, encendidas: cera.filter((k) => k.encendida).length }
    if ((Object.keys(a) as (keyof Aviso)[]).some((k) => a[k] !== ultimo[k])) o.avisa((ultimo = a))
  }

  function fisica(dt: number) {
    vx += (-dx * 120 - vx * 6.5) * dt; vy += (-dy * 120 - vy * 6.5) * dt; dx += vx * dt; dy += vy * dt
    vgiro += (0.12 - vgiro) * Math.min(1, dt * 0.9); giro += vgiro * dt
    if (P0 <= ESPERA + 0.01) return
    viento *= Math.exp(-dt * 2.4); soplo *= Math.exp(-dt * 7)
    const S = M.S
    cera.forEach((k, i) => {
      const otra = cera[1 - i], fx = incl * S * 7 + viento * S * 5 + soplo * S * 2.6 * (i ? 1 : 0.8)
      const mece = Math.sin(reloj * (0.8 + i * 0.13) + i * 2) * S * 0.12
      k.vx += (fx - k.x * 17 - k.vx * 1.7) * dt
      k.vy += (mece - Math.abs(incl) * S * 1.2 - k.y * 17 - k.vy * 1.9) * dt
      k.va += (-incl * 5 - k.vx / S * 1.1 - k.a * 19 - k.va * 1.5) * dt
      k.x += k.vx * dt; k.y += k.vy * dt; k.a += k.va * dt
      // Se tocan: rebotan y se empujan.
      const sep = (M.sitios[1].x + cera[1].x) - (M.sitios[0].x + cera[0].x), min = S * 0.76
      if (i === 0 && sep < min) { const t = (min - sep) / 2; k.x -= t; otra.x += t; const r = k.vx - otra.vx; if (r > 0) { k.vx -= r * 0.85; otra.vx += r * 0.85; k.va += r / S * 0.9; otra.va -= r / S * 0.9 } }
      const lado = W * 0.5 - S * 0.3, cx = M.sitios[i].x + k.x - (M.ancha ? M.sitios[i].x : W / 2)
      if (Math.abs(cx) > lado) { k.x -= cx - Math.sign(cx) * lado; k.vx *= -0.5 }
      // La llama va detrás del movimiento y se tumba con el soplido.
      const quiere = -k.vx / S * 1.1 - incl * 0.8 + viento * 1.6 + soplo * 2.4 * (0.8 + 0.4 * Math.sin(reloj * 31 + i))
      k.vaire += ((quiere - k.aire) * 130 - k.vaire * 11) * dt; k.aire = lim(k.aire + k.vaire * dt, -2.6, 2.6)
      if (k.encendida) {
        k.dano = Math.max(0, k.dano + (soplo > 0.35 ? soplo * (i ? 1.15 : 1.6) : -0.8) * dt)
        if (k.dano > 0.55) { k.encendida = false; k.desde = 0; k.dano = 0 }
      }
      const objetivo = k.encendida ? 1 - Math.min(0.62, soplo * 0.5 + k.dano * 0.5) : 0
      k.viva += (objetivo - k.viva) * Math.min(1, dt * (k.encendida ? 9 : 16))
      k.desde += dt
    })
  }

  function tic(ms: number) {
    pedido = requestAnimationFrame(tic)
    const dt = lim((ms - antes) / 1000 || 0, 0, 0.05); antes = ms
    const m = meta(), r = quieto.matches
    P0 += (m - P0) * (r ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(m - P0) < 0.0004) P0 = m
    reloj += r ? dt * 0.25 : dt
    if (e < M.escrito.fin + 3) e = r ? M.escrito.fin + 9 : e + dt * (P0 > 0.03 && e < M.escrito.fin ? 6 : PRISA)
    if (quiereLlena) { humo = Math.min(1, humo + dt / (r ? 0.2 : 1.9)); if (humo > 0.72) frase = r ? 1 : Math.min(1, frase + dt / 1.9) }
    if (!r) for (let i = 0; i < 2; i++) fisica(dt / 2)
    else cera.forEach((k) => { k.viva = k.encendida ? 1 : 0; if (soplo > 0.35) { k.encendida = false }; k.desde = 99 })
    if (r) soplo = 0
    blanco += (quiereBlanco - blanco) * (r ? 1 : 1 - Math.exp(-dt * 1.3))
    // Mientras se lee, con la mitad de cuadros sobra.
    if (Math.abs(P0 - ESPERA) > 0.002 || cerca || cuadro++ % 2) pinta()
  }

  mide()
  // En el móvil la barra del navegador cambia el alto a cada rato: eso no cuenta.
  const raton = matchMedia('(pointer: fine)')
  let fondo = ''
  const ponFondo = () => { const f = W > H ? '/noche-horizontal.webp' : '/noche-vertical.webp'; if (G && f !== fondo) { fondo = f; G.foto(f, () => { escenario.dataset.sinGl = '' }) } }
  const gira = () => { if (document.documentElement.clientWidth !== W || (raton.matches && innerHeight !== H)) { mide(); ponFondo() } }
  addEventListener('resize', gira)
  if (G) {
    G.cifras(P.textos.cifras.map((q, i) => { const n = q.l[0][0], p = carga.querySelectorAll<SVGPathElement>('[data-cifra]')[i].getBBox(); return { d: P.glifos[n].d, caja: [p.x, p.y, p.width, p.height] } }))
    ponFondo()
  }
  P0 = meta(); if (P0 > 0.05 || quieto.matches) e = 1e3

  let listo = false, visible = true, parado = false
  const corre = () => { cancelAnimationFrame(pedido); if (visible && !parado && listo && !document.hidden) { antes = performance.now(); pedido = requestAnimationFrame(tic) } }
  const toma = () => { if (listo || parado) return; listo = true; escenario.dataset.lista = ''; corre() }
  const an = carga.querySelector('[data-ultimo]')?.getAnimations?.()[0]
  if (e > 100 || !an) toma(); else { an.finished.then(toma, toma); setTimeout(toma, 2000) }
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; corre() }); io.observe(seccion)
  document.addEventListener('visibilitychange', corre)
  const pierde = (ev: Event) => { ev.preventDefault(); escenario.dataset.sinGl = '' }
  o.lienzo.addEventListener('webglcontextlost', pierde)
  let signo = 1

  return {
    sacude(f, x = (signo = -signo), y = -0.5) {
      if (quieto.matches) return
      vx += x * M.bola.R * 3.4 * f; vy += y * M.bola.R * 3.4 * f; vgiro += 2.6 * f * Math.sign(x || 1)
      if (!quiereLlena) humo = Math.min(0.5, humo + f * 0.1)
      cera.forEach((k) => { k.vx += x * M.S * 1.5 * f; k.vy += y * M.S * f })
    },
    inclina(x) { incl += (lim(x, -1, 1) - incl) * 0.18 },
    llena() { quiereLlena = true },
    aclara(v) { quiereBlanco = v; if (v) quiereLlena = true },
    enciende(i) { const k = cera[i]; if (!k.encendida) { k.encendida = true; k.dano = 0 } k.vy += M.S * 0.5; k.va += (i ? -1 : 1) * 0.5 },
    sopla(f, dir = 1) { if (Math.abs(f) > Math.abs(soplo)) soplo = f * dir },
    apaga() { cera.forEach((k) => { if (k.encendida) k.dano = 0.5 }); soplo = 1.2 },
    roza(x, y, v) {
      if (P0 < 1.7) return
      cera.forEach((k, i) => { const d = Math.hypot(M.sitios[i].x + k.x - x, M.sitios[i].y - M.S * 0.3 - y) / M.S; if (d < 0.9) { k.vx += lim(v, -1.5, 1.5) * M.S * 0.5 * (1 - d); viento = lim(viento + v * 0.05, -0.6, 0.6) } })
    },
    para() {
      parado = true; cancelAnimationFrame(pedido); io.disconnect(); removeEventListener('resize', gira)
      document.removeEventListener('visibilitychange', corre); o.lienzo.removeEventListener('webglcontextlost', pierde); delete escenario.dataset.lista
    },
  }
}
