'use client'
import { useRef, useState } from 'react'
import { pide } from '@/datos/pide'
import { Placa } from './Placa'

const DICE: Record<string, string> = { no: 'Esa no es. Mira bien la invitación.', muchos: 'Demasiados intentos. Espera diez minutos.', red: 'No hay conexión. Prueba otra vez.' }

export function Puerta() {
  const campo = useRef<HTMLInputElement>(null)
  const [fallo, setFallo] = useState(''), [espera, setEspera] = useState(false)
  return (
    <main className="puerta">
      <form onSubmit={async (e) => {
        e.preventDefault()
        const clave = campo.current!.value
        if (!clave.trim()) return campo.current!.focus()
        setEspera(true); setFallo('')
        try { await pide('/api/entrar', 'POST', { clave }); location.reload() } catch (x) { setFallo((x as Error).message); setEspera(false); campo.current!.select() }
      }}>
        <h1><label htmlFor="clave">¿Cuál es la clave?</label></h1>
        <input ref={campo} id="clave" name="clave" className="campo" autoComplete="off" autoCapitalize="none" spellCheck={false} enterKeyHint="go" aria-describedby="dice" aria-invalid={!!fallo} />
        <Placa espera={espera}>{espera ? 'Abriendo…' : 'Entrar'}</Placa>
        <p id="dice" role="alert">{fallo && (DICE[fallo] ?? 'Algo ha fallado. Prueba otra vez.')}</p>
        <noscript><p>Esta web necesita JavaScript para abrirse.</p></noscript>
      </form>
    </main>
  )
}
