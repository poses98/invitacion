import { llama } from '@/servidor/base'
import { ajustes, con, daPase, di, huella, igual, lee, llana } from '@/servidor/pase'

export const POST = con(async (r: Request) => {
  const c = await lee(r)
  if (typeof c?.clave !== 'string' || c.clave.length > 200) return di({ error: 'mal' }, 400)
  const q = huella(r, 'entrar')
  if (!(await llama<boolean>('apunta_intento', { p_quien: q, p_max: 12, p_minutos: 10 }))) return di({ error: 'muchos' }, 429)
  const { clave } = await ajustes()
  if (clave && !igual(llana(c.clave), llana(clave))) return di({ error: 'no' }, 401)
  await llama('olvida_intentos', { p_quien: q }); if (clave) await daPase(clave)
  return di({ ok: true })
})
