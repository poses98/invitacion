import 'server-only'
import type { DatosPanel, Estado, Evento, Invitacion } from '@/datos/contrato'
import { invitacionDemo } from '@/datos/demo'
import { limpiaEvento, limpiaPrensa } from '@/datos/reglas'
import { llama } from './base'
import { modo } from './modo'
import { quien } from './pase'

/** Lo que se pinta de entrada. null = Supabase responde, pero nadie ha rellenado aún el evento.
    Si Supabase falla, esto falla: en producción nunca salen los datos de la demo. */
export async function leeInvitacion(): Promise<Invitacion | null> {
  if (modo() === 'demo') return invitacionDemo()
  const [estado, evento, prensa] = await Promise.all([llama<Estado>('estado', { p_sesion: await quien() }), leeEvento(), llama('lee_periodico')])
  return evento && { evento, estado, prensa: limpiaPrensa(prensa) }
}
export const leeEvento = async (): Promise<Evento | null> => limpiaEvento(await llama('lee_evento'))
export async function leePanel(): Promise<DatosPanel> {
  const [d, evento, prensa] = await Promise.all([llama<Pick<DatosPanel, 'ajustes' | 'invitados'>>('panel_datos'), leeEvento(), llama('lee_periodico')])
  return { ...d, evento, prensa: limpiaPrensa(prensa) }
}
