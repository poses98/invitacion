import type { Metadata } from 'next'
import { connection } from 'next/server'
import mapa from '@/datos/mapa.json'
import { leePanel } from '@/servidor/inicio'
import { modo } from '@/servidor/modo'
import { enPanel } from '@/servidor/pase'
import { Panel } from './Panel'
import './panel.css'

export const metadata: Metadata = { title: 'Panel', robots: { index: false, follow: false } }
export default async function Pagina() {
  await connection()
  const m = modo()
  return <Panel modo={m} inicial={m === 'supabase' && (await enPanel()) ? await leePanel() : null} mapaDe={mapa.lugar} />
}
