import type { Metadata, Viewport } from 'next'
import { Alegreya, Charm } from 'next/font/google'
import './global.css'

const libro = Alegreya({ subsets: ['latin'], weight: ['500', '700', '900'], variable: '--libro', display: 'swap' })
const pluma = Charm({ subsets: ['latin'], weight: '700', variable: '--pluma', display: 'swap', preload: false })

// Esto se ve sin clave y al compartir el enlace: ni nombres ni sitio.
const titulo = 'Estás invitado', description = 'Hay algo que se te olvida. Entra y dime si vienes.'
export const metadata: Metadata = {
  title: titulo, description, openGraph: { title: titulo, description, type: 'website', locale: 'es_ES' }, twitter: { card: 'summary_large_image' },
  metadataBase: new URL(process.env.SITIO_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')),
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#04100f' }

export default function Raiz({ children }: { children: React.ReactNode }) {
  return <html lang="es" className={`${libro.variable} ${pluma.variable}`}><body>{children}</body></html>
}
