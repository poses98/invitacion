import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Por aquí no es' }
export default function NoEsta() {
  return <main className="puerta"><div><h1>Por aquí no es</h1><p>Esta página no existe. Las pisadas van en la otra dirección.</p><a className="placa" href="/"><span>Volver al principio</span></a></div></main>
}
