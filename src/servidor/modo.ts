import 'server-only'
import type { Modo } from '@/datos/contrato'

/* El único sitio que mira las variables de entorno de Supabase.
   Con las tres y con buena forma → producción. Si no → demo, sin tocar la red. */
export type Conexion = { url: string; publica: string; secreta: string }
const HACEN_FALTA = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY'] as const
let dicho = false

export function conexion(): Conexion | null {
  const [url, publica, secreta] = HACEN_FALTA.map((n) => process.env[n]?.trim() ?? '')
  let buena = false
  try { const u = new URL(url); buena = u.protocol === 'https:' || (u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)) } catch {}
  if (buena && publica && secreta) return { url: url.replace(/\/+$/, ''), publica, secreta }
  // Sin ninguna es lo normal. A medias es un despiste, y quien despliega debe poder verlo en el registro.
  if ((url || publica || secreta) && !dicho) {
    dicho = true
    console.warn(`Supabase está a medias (revisa ${HACEN_FALTA.filter((n, i) => ![buena, publica, secreta][i]).join(', ')}): la web arranca en modo demo.`)
  }
  return null
}
export const modo = (): Modo => (conexion() ? 'supabase' : 'demo')
