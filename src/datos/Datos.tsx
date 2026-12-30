'use client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Medio, Modo, Proveedor } from './contrato'
import { proveedorDemo } from './demo'
import { proveedorSupabase } from './supabase'

const Caja = createContext<Proveedor | null>(null)
/** El único sitio donde se elige proveedor. El modo lo decide el servidor (src/servidor/modo.ts). */
export function Datos({ modo, children }: { modo: Modo; children: ReactNode }) {
  const [p] = useState(() => (modo === 'demo' ? proveedorDemo() : proveedorSupabase()))
  return <Caja value={p}>{children}</Caja>
}
export function useDatos(): Proveedor {
  const p = useContext(Caja); if (!p) throw new Error('Falta <Datos>'); return p
}
/** La dirección de una foto o un vídeo; undefined mientras no se sabe. */
export function useMedio(m: Medio | null, que: 'foto' | 'video' = m?.tipo ?? 'foto'): string | undefined {
  const p = useDatos(), u = m ? p.medio(m.id, que) : undefined, [luego, setLuego] = useState<{ k: string; u: string }>(), k = `${m?.id}.${que}`
  useEffect(() => { if (!(u instanceof Promise)) return; let vivo = true; void u.then((x) => vivo && setLuego({ k, u: x })); return () => { vivo = false } }, [u, k])
  return typeof u === 'string' ? u : (luego?.k === k && luego.u) || undefined
}
