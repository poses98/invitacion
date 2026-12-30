'use client'
import { useDatos } from '@/datos/Datos'

/** Solo en la demo: avisa de que todo es de mentira, lleva al panel y vuelve a empezar. */
export function Demo({ pie, alReiniciar }: { pie?: boolean; alReiniciar: () => void }) {
  if (useDatos().modo !== 'demo') return null
  if (!pie) return <a className="es-demo" href="#demo">Demo</a>
  return (
    <aside id="demo" className="demo" aria-label="Sobre esta demo">
      <p>Esto es una demo: las personas, el sitio y las noticias son inventados, y lo que hagas se queda en tu navegador.</p>
      <p><a className="hilo" href="/panel">Ver el panel</a><button type="button" className="hilo" onClick={alReiniciar}>Empezar de cero</button></p>
    </aside>
  )
}
