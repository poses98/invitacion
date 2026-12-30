/** Baja poco a poco hasta un sitio. Si la persona toca, gira la rueda o pulsa una tecla, manda ella. */
export function viaja(a: HTMLElement) {
  const raiz = document.documentElement, falta = () => a.getBoundingClientRect().top
  const llega = () => a.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  if (raiz.dataset.viaja !== undefined) return
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { scrollTo({ top: scrollY + falta(), behavior: 'instant' }); return llega() }
  const y0 = scrollY, dura = Math.max(2500, Math.min(8000, (falta() / innerHeight) * 750)), t0 = performance.now(), gestos = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
  let id = 0
  const para = () => { cancelAnimationFrame(id); gestos.forEach((g) => removeEventListener(g, para)); delete raiz.dataset.viaja; dispatchEvent(new Event('finviaje')) }
  const paso = (ms: number) => {
    const t = Math.max(0, Math.min(1, (ms - t0) / dura)), u = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
    // El destino se mide en cada cuadro: la página puede crecer por el camino.
    scrollTo({ top: y0 + (scrollY + falta() - y0) * u, behavior: 'instant' })
    if (t < 1) id = requestAnimationFrame(paso); else { para(); llega() }
  }
  raiz.dataset.viaja = ''; gestos.forEach((g) => addEventListener(g, para, { passive: true })); id = requestAnimationFrame(paso)
}
