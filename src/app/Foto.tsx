'use client'
import { useEffect, useRef } from 'react'

/** Foto que se mueve: solo se descarga y anda cuando se ve. */
export function Foto({ video, foto, an, al, dice }: { video?: string; foto?: string; an: number; al: number; dice: string }) {
  const v = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)')
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !q.matches) v.current?.play().catch(() => {}); else v.current?.pause() }, { rootMargin: '20%' })
    io.observe(v.current!)
    return () => io.disconnect()
  }, [video])
  return <video ref={v} src={video} poster={foto} width={an} height={al} muted loop playsInline preload="none" aria-label={dice} />
}
