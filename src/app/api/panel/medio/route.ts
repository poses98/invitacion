import { randomUUID } from 'node:crypto'
import { guardaMedio, tipoDe } from '@/servidor/base'
import { con, deAqui, di, enPanel } from '@/servidor/pase'

const TOPE = 4_200_000
/** Guarda una foto, o un vídeo con su foto, y devuelve su id. No sale en la web hasta guardar donde se use. */
export const POST = con(async (r: Request) => {
  if (!(await enPanel())) return di({ error: 'panel' }, 401)
  if (!deAqui(r)) return di({ error: 'mal' }, 400)
  if (Number(r.headers.get('content-length') ?? Infinity) > TOPE) return di({ error: 'grande' }, 413)
  const f = await r.formData().catch(() => null), v = f?.get('video') ?? null, i = f?.get('foto')
  if (!(i instanceof File) || typeof v === 'string') return di({ error: 'mal' }, 400)
  const bi = new Uint8Array(await i.arrayBuffer()), bv = v && new Uint8Array(await v.arrayBuffer()), ti = tipoDe(bi), tv = bv && tipoDe(bv)
  if (!ti?.startsWith('image/') || (bv && !tv?.startsWith('video/'))) return di({ error: 'mal' }, 400)
  const id = randomUUID()
  await Promise.all([guardaMedio(`${id}.foto`, bi, ti), bv && guardaMedio(`${id}.video`, bv, tv!)])
  return di({ id })
})
