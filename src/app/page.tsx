import type { Metadata } from 'next'
import { connection } from 'next/server'
import mapa from '@/datos/mapa.json'
import letras from '@/datos/pluma.json'
import { compone, type Letras } from '@/motor/compone'
import { leeInvitacion } from '@/servidor/inicio'
import { modo } from '@/servidor/modo'
import { dentro } from '@/servidor/pase'
import { Invitacion } from './Invitacion'
import type { DatosMapa } from './Mapa'
import { Puerta } from './Puerta'

export async function generateMetadata(): Promise<Metadata> {
  await connection()
  // Una invitación de verdad no debe salir en los buscadores.
  return modo() === 'demo' ? { description: 'Una invitación de cumpleaños interactiva. Demo con datos inventados.' } : { robots: { index: false, follow: false } }
}

export default async function Pagina() {
  await connection() // el modo se decide al servir, no al compilar
  const fondo = (
    <>
      <link rel="preload" as="image" href="/noche-vertical.webp" media="(orientation: portrait)" />
      <link rel="preload" as="image" href="/noche-horizontal.webp" media="(orientation: landscape)" />
    </>
  )
  if (!(await dentro())) return <>{fondo}<Puerta /></>
  const v = await leeInvitacion()
  if (!v) return <main className="puerta"><div><h1>Aún no está lista</h1><p>Vuelve dentro de un rato. Si es tu invitación, rellénala en el panel.</p></div></main>
  return <>{fondo}<Invitacion modo={modo()} v={v} pluma={compone(letras as unknown as Letras, v.evento)} mapa={mapa as unknown as DatosMapa} /></>
}
