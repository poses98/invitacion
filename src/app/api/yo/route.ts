import { limpiaRespuesta, UUID } from '@/datos/reglas'
import { llama, sesionNueva } from '@/servidor/base'
import { con, dentro, di, guardaYo, huella, lee, quien } from '@/servidor/pase'

const FALLO: Record<string, number> = { cogido: 409, ya_tienes: 409, cerrado: 403, sin_nombre: 409 }
const estado = async () => llama('estado', { p_sesion: await quien() })

export const GET = con(async () => ((await dentro()) ? di(await estado()) : di({ error: 'clave' }, 401)))

/** Quedarse con un nombre. */
export const POST = con(async (r: Request) => {
  if (!(await dentro())) return di({ error: 'clave' }, 401)
  const c = await lee(r)
  if (typeof c?.id !== 'string' || !UUID.test(c.id)) return di({ error: 'mal' }, 400)
  if (!(await llama<boolean>('apunta_intento', { p_quien: huella(r, 'nombre'), p_max: 40, p_minutos: 60 }))) return di({ error: 'muchos' }, 429)
  const antes = await quien(), s = antes ?? (await sesionNueva())
  const f = await llama<string>('reserva', { p_invitado: c.id, p_sesion: s })
  if (f !== 'ok') return di({ error: f }, FALLO[f] ?? 500)
  if (!antes) await guardaYo(s)
  return di(await llama('estado', { p_sesion: s }))
})

/** Contestar o cambiar la respuesta. */
export const PUT = con(async (r: Request) => {
  if (!(await dentro())) return di({ error: 'clave' }, 401)
  const p = limpiaRespuesta(await lee(r)), s = await quien()
  if (!s) return di({ error: 'sin_nombre' }, 409)
  if (!p) return di({ error: 'mal' }, 400)
  const f = await llama<string>('responde', { p_sesion: s, p })
  return f === 'ok' ? di(await estado()) : di({ error: f }, FALLO[f] ?? 500)
})
