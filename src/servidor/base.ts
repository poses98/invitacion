import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { conexion } from './modo'

/* Proveedor Supabase, el lado del servidor. Una sola puerta: las funciones de supabase/migrations. */
const datos = () => { const c = conexion(); if (!c) throw new Error('sin Supabase'); return c }

export async function llama<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { url, secreta } = datos()
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', cache: 'no-store', headers: { apikey: secreta, 'content-type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(`${fn}: ${r.status}`)
  const t = await r.text()
  return (t ? JSON.parse(t) : null) as T
}

const cliente = (clave: string): SupabaseClient => createClient(datos().url, clave, { auth: { persistSession: false, autoRefreshToken: false } })
/** Sesión anónima, solo en el momento de quedarse con un nombre. */
export async function sesionNueva(): Promise<string> {
  const { data, error } = await cliente(datos().publica).auth.signInAnonymously()
  if (error || !data.user) throw error ?? new Error('sin sesión')
  return data.user.id
}

/* Fotos y vídeos subidos desde el panel: cajón privado «medios». */
const cajon = () => cliente(datos().secreta).storage.from('medios')
export async function guardaMedio(n: string, b: Uint8Array, tipo: string) {
  const { error } = await cajon().upload(n, b, { contentType: tipo }); if (error) throw error
}
export async function traeMedio(n: string): Promise<Uint8Array<ArrayBuffer>> {
  const { data, error } = await cajon().download(n); if (error) throw error
  return new Uint8Array(await data.arrayBuffer())
}
export async function borraMedios(ns: string[]) { const { error } = await cajon().remove(ns); if (error) throw error }
export async function listaMedios(): Promise<{ nombre: string; creado: number }[]> {
  const { data, error } = await cajon().list('', { limit: 1000 }); if (error) throw error
  return data.map((f) => ({ nombre: f.name, creado: f.created_at ? +new Date(f.created_at) : Date.now() }))
}
/** Qué es de verdad un fichero, por sus primeros bytes. */
export function tipoDe(b: Uint8Array): string | null {
  const t = (i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n))
  if (t(4, 4) === 'ftyp') return 'video/mp4'
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm'
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg'
  if (t(0, 4) === 'RIFF' && t(8, 4) === 'WEBP') return 'image/webp'
  return t(1, 3) === 'PNG' ? 'image/png' : null
}
