import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import type { Ajustes } from '@/datos/contrato'
import { llama } from './base'
import { conexion, modo } from './modo'

const DIA = 86400, PASE = 'pase', YO = 'yo', PANEL = 'panel'

const firma = (t: string) => {
  // Sin SECRETO se firma con la clave secreta de Supabase; con él, cambiar esa clave no echa a nadie.
  const s = process.env.SECRETO?.trim() || conexion()?.secreta
  if (!s) throw new Error('sin con qué firmar')
  return createHmac('sha256', s).update(t).digest('base64url')
}
export const igual = (a: string, b: string) => timingSafeEqual(Buffer.from(firma('=' + a)), Buffer.from(firma('=' + b)))
/** Da igual escribirla con mayúsculas, espacios o tildes. */
export const llana = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase()

/** En localhost no hay HTTPS, y algunos navegadores no guardarían la cookie. */
const enCasa = async () => /^(localhost|127\.0\.0\.1)(:|$)/.test((await headers()).get('host') ?? '')
async function pon(nombre: string, valor: string, dias: number) {
  (await cookies()).set(nombre, valor, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production' && !(await enCasa()), path: '/', maxAge: dias * DIA })
}

export const ajustes = () => llama<Ajustes>('lee_ajustes')
export const daPase = (clave: string) => pon(PASE, firma('pase:' + llana(clave)), 60)
/** La demo es pública. En producción también, salvo que en el panel se haya puesto una clave. */
export async function dentro(): Promise<boolean> {
  if (modo() === 'demo') return true
  const { clave } = await ajustes()
  if (!clave) return true
  const p = (await cookies()).get(PASE)?.value
  return !!p && igual(p, firma('pase:' + llana(clave)))
}

export const guardaYo = (sesion: string) => pon(YO, `${sesion}.${firma('yo:' + sesion)}`, 60)
export async function quien(): Promise<string | null> {
  const [s, f] = ((await cookies()).get(YO)?.value ?? '').split('.')
  return s && f && igual(f, firma('yo:' + s)) ? s : null
}

const delPanel = (hasta: string) => firma(`panel:${hasta}:${process.env.PANEL_CLAVE}`)
export async function abrePanel() { const h = String(Date.now() + 30 * DIA * 1000); await pon(PANEL, `${h}.${delPanel(h)}`, 30) }
export async function cierraPanel() { (await cookies()).delete(PANEL) }
export async function enPanel(): Promise<boolean> {
  const [h, f] = ((await cookies()).get(PANEL)?.value ?? '').split('.')
  return !!process.env.PANEL_CLAVE && !!h && !!f && Number(h) > Date.now() && igual(f, delPanel(h))
}

/** Quién llama, sin guardar su IP. */
export const huella = (r: Request, sitio: string) => `${sitio}:${firma('ip:' + (r.headers.get('x-real-ip') ?? r.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local')).slice(0, 22)}`

export const di = (cuerpo: unknown, status = 200) => Response.json(cuerpo, { status, headers: { 'cache-control': 'private, no-store' } })
/** La petición sale de nuestra propia web. */
export function deAqui(r: Request): boolean {
  const o = r.headers.get('origin')
  try { return !o || new URL(o).host === r.headers.get('host') } catch { return false }
}
/** Lee JSON de nuestra propia web; null si viene de otra o no es válido. */
export async function lee(r: Request): Promise<Record<string, unknown> | null> {
  if (!deAqui(r)) return null
  if (!r.headers.get('content-type')?.startsWith('application/json') || Number(r.headers.get('content-length') ?? 0) > 80000) return null
  try { const j = await r.json(); return j && typeof j === 'object' && !Array.isArray(j) ? j : null } catch { return null }
}
/** Envuelve una ruta que solo existe con Supabase: en la demo, 404 y ni un paso más. */
export const con = <A extends unknown[]>(f: (...a: A) => Promise<Response>) => async (...a: A) => {
  if (modo() === 'demo') return di({ error: 'demo' }, 404)
  try { return await f(...a) } catch (e) { console.error(e instanceof Error ? e.message : e); return di({ error: 'servidor' }, 500) }
}
