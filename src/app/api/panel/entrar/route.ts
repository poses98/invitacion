import { llama } from '@/servidor/base'
import { abrePanel, cierraPanel, con, deAqui, di, huella, igual, lee } from '@/servidor/pase'

export const POST = con(async (r: Request) => {
  const c = await lee(r), buena = process.env.PANEL_CLAVE
  if (typeof c?.clave !== 'string' || c.clave.length > 200) return di({ error: 'mal' }, 400)
  if (!buena) return di({ error: 'sin_panel' }, 403)
  const q = huella(r, 'panel')
  if (!(await llama<boolean>('apunta_intento', { p_quien: q, p_max: 6, p_minutos: 15 }))) return di({ error: 'muchos' }, 429)
  if (!igual(c.clave, buena)) return di({ error: 'no' }, 401)
  await llama('olvida_intentos', { p_quien: q }); await abrePanel()
  return di({ ok: true })
})
export const DELETE = con(async (r: Request) => { if (!deAqui(r)) return di({ error: 'mal' }, 400); await cierraPanel(); return di({ ok: true }) })
