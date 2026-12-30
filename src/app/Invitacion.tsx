'use client'
import { useCallback, useLayoutEffect, useState } from 'react'
import type { Invitacion as Contenido, Modo } from '@/datos/contrato'
import { Datos, useDatos } from '@/datos/Datos'
import type { Letras } from '@/motor/compone'
import type { Pluma } from '@/motor/pluma'
import { Carga } from './Carga'
import { Historia } from './Historia'
import type { DatosMapa } from './Mapa'

type Todo = { v: Contenido; pluma: Pluma }
const letrasDe = (v: Contenido) => JSON.stringify([v.evento.nombre, v.evento.edad, v.evento.mensaje])

function Lleva({ mapa, ...inicial }: Todo & { mapa: DatosMapa }) {
  const datos = useDatos(), [{ v, pluma, n }, pon] = useState({ ...inicial, n: 0 })
  // En la demo, lo que este navegador tenga guardado sustituye a lo de serie antes de que se vea nada.
  useLayoutEffect(() => {
    const g = datos.guardado(); if (!g) return
    if (letrasDe(g) === letrasDe(inicial.v)) { pon({ v: g, pluma: inicial.pluma, n: 1 }); return }
    let vivo = true
    void Promise.all([import('@/motor/compone'), import('@/datos/pluma.json')]).then(([{ compone }, l]) => { if (vivo) pon({ v: g, pluma: compone(l.default as unknown as Letras, g.evento), n: 1 }) })
    return () => { vivo = false }
    // Solo al llegar: después manda lo que se va haciendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos])
  const reinicia = useCallback(async () => { await datos.reinicia(); history.scrollRestoration = 'manual'; scrollTo(0, 0); location.replace('/') }, [datos])
  return <Historia key={n} v={v} pluma={pluma} mapa={mapa} carga={<Carga pluma={pluma} />} alReiniciar={reinicia} />
}
export function Invitacion({ modo, ...x }: Todo & { modo: Modo; mapa: DatosMapa }) {
  return <Datos modo={modo}><Lleva {...x} /></Datos>
}
