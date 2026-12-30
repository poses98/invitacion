import { UUID } from '@/datos/reglas'
import { tipoDe, traeMedio } from '@/servidor/base'
import { con, dentro, di, enPanel } from '@/servidor/pase'

/** Sirve una foto o un vídeo del cajón privado, solo a quien puede ver la invitación. */
export const GET = con(async (r: Request, { params }: { params: Promise<{ cual: string }> }) => {
  if (!(await dentro()) && !(await enPanel())) return di({ error: 'clave' }, 401)
  const { cual } = await params, [id, que, mas] = cual.split('.')
  if (!UUID.test(id) || (que !== 'foto' && que !== 'video') || mas !== undefined) return di({ error: 'no' }, 404)
  let b: Uint8Array<ArrayBuffer>
  try { b = await traeMedio(cual) } catch (e) { console.error('medio:', e instanceof Error ? e.message : e); return di({ error: 'no' }, 404) }
  const cab = { 'content-type': tipoDe(b) ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=86400' }
  // Safari pide los vídeos a trozos.
  const m = /^bytes=(\d*)-(\d*)$/.exec(r.headers.get('range') ?? '')
  if (!m || (!m[1] && !m[2])) return new Response(b, { headers: { ...cab, 'content-length': String(b.length) } })
  const a = m[1] ? +m[1] : Math.max(0, b.length - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1
  if (a > z) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${b.length}` } })
  return new Response(b.slice(a, z + 1), { status: 206, headers: { ...cab, 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': String(z - a + 1) } })
})
