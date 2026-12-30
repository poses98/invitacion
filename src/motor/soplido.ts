/** Escucha el micrófono solo para notar un soplido: ni se graba ni sale del móvil. */
export async function escuchaSoplido(sopla: (f: number) => void): Promise<(() => void) | null> {
  if (!navigator.mediaDevices?.getUserMedia) return null
  let s: MediaStream
  try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }) } catch { return null }
  const c = new AudioContext(), an = c.createAnalyser(); await c.resume()
  an.fftSize = 1024; an.smoothingTimeConstant = 0.3
  c.createMediaStreamSource(s).connect(an)
  const onda = new Float32Array(an.fftSize), f = new Uint8Array(an.frequencyBinCount), hz = c.sampleRate / an.fftSize
  let fondo = 0.02, seguido = 0, id = 0, antes = performance.now()
  const mira = () => {
    id = requestAnimationFrame(mira)
    const ya = performance.now(), dt = Math.min(0.1, (ya - antes) / 1000); antes = ya
    an.getFloatTimeDomainData(onda); an.getByteFrequencyData(f)
    const rms = Math.sqrt(onda.reduce((a, v) => a + v * v, 0) / onda.length)
    // Un soplido es ruido: energía repartida sin huecos por los graves, no picos como la voz.
    const bandas = f.subarray(1, Math.round(1100 / hz)), media = bandas.reduce((a, v) => a + v, 0) / bandas.length
    const llano = bandas.reduce((a, v) => a + (v > media * 0.62 ? 1 : 0), 0) / bandas.length
    const es = rms > Math.max(0.045, fondo * 3) && media > 105 && llano > 0.72
    if (!es) fondo += (Math.min(rms, 0.05) - fondo) * dt
    seguido = es ? seguido + dt : Math.max(0, seguido - dt * 3)
    if (seguido > 0.08) sopla(Math.min(1.4, 0.45 + rms * 4))
  }
  mira()
  return () => { cancelAnimationFrame(id); s.getTracks().forEach((t) => t.stop()); void c.close() }
}
