type ConPermiso = typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> }
const D = () => (typeof DeviceMotionEvent === 'undefined' ? null : (DeviceMotionEvent as ConPermiso))

/** En iOS solo se puede pedir dentro de un toque y con HTTPS. */
export async function pideSensor(): Promise<boolean> {
  const d = D()
  if (!d || !isSecureContext) return false
  if (!d.requestPermission) return true
  try { return (await d.requestPermission()) === 'granted' } catch { return false }
}

/** Escucha el móvil: sacudidas e inclinación (‑1 izquierda, 1 derecha). */
export function escuchaMovil(o: { agita: (f: number, x: number, y: number) => void; inclina: (x: number) => void }): { hay: () => boolean; para: () => void } {
  let a: [number, number, number] | null = null, ultimo = 0, hay = false
  // iOS da el signo contrario que Android.
  const signo = D()?.requestPermission ? 1 : -1
  const oye = (e: DeviceMotionEvent) => {
    const g = e.accelerationIncludingGravity
    if (!g || g.x === null || g.y === null || g.z === null) return
    hay = true
    const b: [number, number, number] = [g.x * signo, g.y * signo, g.z]
    const giro = ((screen.orientation?.angle ?? 0) * Math.PI) / 180
    o.inclina((b[0] * Math.cos(giro) + b[1] * Math.sin(giro)) / 9.8)
    if (a) {
      const x = b[0] - a[0], y = b[1] - a[1], cambio = Math.hypot(x, y, b[2] - a[2]), ya = performance.now()
      if (cambio > 9 && ya - ultimo > 70) { ultimo = ya; const l = Math.hypot(x, y) || 1; o.agita(Math.min(1, cambio / 32), x / l, y / l) }
    }
    a = b
  }
  addEventListener('devicemotion', oye)
  return { hay: () => hay, para: () => removeEventListener('devicemotion', oye) }
}
