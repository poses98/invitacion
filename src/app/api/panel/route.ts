import { limpiaAccion, mediosDe } from '@/datos/reglas'
import { borraMedios, listaMedios, llama } from '@/servidor/base'
import { leePanel } from '@/servidor/inicio'
import { con, di, enPanel, lee } from '@/servidor/pase'

export const GET = con(async () => ((await enPanel()) ? di(await leePanel()) : di({ error: 'panel' }, 401)))

export const POST = con(async (r: Request) => {
  if (!(await enPanel())) return di({ error: 'panel' }, 401)
  const a = limpiaAccion(await lee(r))
  if (typeof a === 'string') return di({ error: a }, 400)
  const conMedios = a.que === 'evento' || a.que === 'prensa', antes = conMedios ? mediosDe(await leePanel()) : null
  if (a.que === 'edita') {
    const f = await llama<string>('panel_edita', { p_id: a.id, p_nombre: a.nombre, p_mas_uno: a.masUno })
    if (f !== 'ok') return di({ error: f }, 409)
  } else if (a.que === 'anade') await llama('panel_anade', { p_nombres: a.nombres })
  else if (a.que === 'quita') await llama('panel_quita', { p_id: a.id })
  else if (a.que === 'libera') await llama('panel_libera', { p_id: a.id })
  else if (a.que === 'ajusta') await llama('panel_ajusta', { p: a.cambios })
  else if (a.que === 'evento') await llama('panel_evento', { p: a.evento })
  else await llama('panel_periodico', { p: a.prensa })
  const d = await leePanel()
  if (antes) {
    // Se tira lo que se acaba de quitar y lo que lleve un día subido sin usarse; lo recién subido puede estar aún sin guardar.
    try {
      const usa = mediosDe(d), sobra = (await listaMedios()).filter((f) => { const id = f.nombre.split('.')[0]; return !usa.has(id) && (antes.has(id) || Date.now() - f.creado > 86400_000) })
      if (sobra.length) await borraMedios(sobra.map((f) => f.nombre))
    } catch (e) { console.error('no se han borrado fotos viejas:', e instanceof Error ? e.message : e) }
  }
  return di(d)
})
