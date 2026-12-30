'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { escuchaMovil, pideSensor } from '@/motor/agitado'
import { arranca, type Aviso, type Historia as Motor } from '@/motor/historia'
import type { Pluma } from '@/motor/pluma'
import { escuchaSoplido } from '@/motor/soplido'
import { Demo } from './Demo'
import { Periodico } from './Periodico'
import { Mapa, type DatosMapa } from './Mapa'
import type { Invitacion } from '@/datos/contrato'
import { cuandoEs, direccion } from '@/datos/reglas'
import { viaja } from '@/motor/viaje'
import { Placa } from './Placa'
import { Respuesta } from './Respuesta'
import { Snitch } from './Snitch'

type Fase = 'dormida' | 'agita' | 'toca' | 'llena'
type Velas = 'encender' | 'soplar' | 'oyendo' | 'dedo' | 'apagadas'

export function Historia({ v, pluma, mapa, carga, alReiniciar }: { v: Invitacion; pluma: Pluma; mapa: DatosMapa; carga: ReactNode; alReiniciar: () => void }) {
  const { evento, estado, prensa } = v
  const seccion = useRef<HTMLElement>(null), escenario = useRef<HTMLDivElement>(null), lienzo = useRef<HTMLCanvasElement>(null)
  const tinta = useRef<HTMLCanvasElement>(null), refCarga = useRef<HTMLDivElement>(null), toque = useRef<HTMLButtonElement>(null)
  const v2 = useRef<HTMLButtonElement>(null), v9 = useRef<HTMLButtonElement>(null)
  const motor = useRef<Motor | null>(null), movil = useRef<ReturnType<typeof escuchaMovil> | null>(null), micro = useRef<(() => void) | null>(null)
  const contenido = useRef<HTMLDivElement>(null), hueco = useRef<HTMLDivElement>(null)
  const [consultas] = useState(() => new QueryClient()), [dicho, setDicho] = useState(!!estado.yo?.respuesta), hecho = useRef(dicho)
  const suma = useRef<number | null>(null)
  const [aviso, setAviso] = useState<Aviso>({ escrito: false, escena: 0, llena: false, encendidas: 0 })
  const [fase, setFase] = useState<Fase>('dormida')
  const [velas, setVelas] = useState<Velas>('encender')

  const llena = useCallback(() => { suma.current = null; motor.current?.llena(); setFase('llena') }, [])
  const siente = useCallback(() => {
    movil.current ??= escuchaMovil({
      agita: (f, x, y) => {
        motor.current?.sacude(f, x, y)
        if (suma.current !== null && (suma.current += f) > 2.2) llena()
      },
      inclina: (x) => motor.current?.inclina(x),
    })
  }, [llena])

  useEffect(() => {
    const m = arranca({
      seccion: seccion.current!, escenario: escenario.current!, lienzo: lienzo.current!, tinta: tinta.current!, carga: refCarga.current!,
      contenido: contenido.current!, hueco: hueco.current!, toque: toque.current!, velas: [v2.current!, v9.current!], pluma, avisa: setAviso,
    })
    motor.current = m; if (hecho.current) m.aclara(1)
    return () => { m.para(); movil.current?.para(); movil.current = null; micro.current?.(); micro.current = null }
  }, [pluma])

  // De encendidas a apagadas, sea soplando, con el dedo o con el botón.
  useEffect(() => {
    if (aviso.encendidas === 2) setVelas((v) => (v === 'encender' || v === 'apagadas' ? 'soplar' : v))
    if (aviso.encendidas === 0) setVelas((v) => { if (v === 'encender') return v; micro.current?.(); micro.current = null; return 'apagadas' })
  }, [aviso.encendidas])

  const alConfirmar = useCallback((si: boolean, claro: number) => { hecho.current = si; setDicho(si); motor.current?.aclara(claro) }, [])
  // Quien llega a contestar sin haber tocado la bola la encuentra ya roja.
  useEffect(() => {
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) motor.current?.llena() }); io.observe(hueco.current!)
    return () => io.disconnect()
  }, [])

  const toca = () => { motor.current?.sacude(1); if (fase !== 'llena') llena() }
  const despierta = async () => {
    motor.current?.sacude(0.4)
    if (!matchMedia('(pointer: coarse)').matches) return toca() // con ratón no hay nada que agitar
    if (!(await pideSensor())) return setFase('toca')
    siente(); suma.current = 0; setFase('agita')
    setTimeout(() => { if (!movil.current?.hay()) setFase((f) => (f === 'agita' ? 'toca' : f)) }, 1200)
  }
  const enciende = async (i: number) => {
    motor.current?.enciende(i)
    if (!movil.current && matchMedia('(pointer: coarse)').matches && (await pideSensor())) siente()
  }
  const sopla = async () => {
    const fin = await escuchaSoplido((f) => motor.current?.sopla(f))
    if (!fin) return setVelas('dedo')
    micro.current?.(); micro.current = fin; setVelas('oyendo')
  }

  // El atajo de arriba sobra en cuanto se llega a las preguntas.
  const [pasado, setPasado] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([x]) => setPasado(x.isIntersecting || x.boundingClientRect.top < 0), { rootMargin: '0px 0px -35% 0px' }); io.observe(document.getElementById('respuesta')!)
    return () => io.disconnect()
  }, [])

  const en = aviso.escena
  return (
    <main>
      <Demo alReiniciar={alReiniciar} />
      {!dicho && <div className="atajo" data-fuera={pasado || undefined} inert={pasado}><Placa onClick={() => viaja(document.getElementById('respuesta')!)}>Confirmar asistencia</Placa></div>}
      <section ref={seccion} className="historia">
        <div ref={escenario} className="escenario" onPointerMove={(e) => {
          const c = e.currentTarget.getBoundingClientRect(), v = e.movementX / 14
          motor.current?.roza(e.clientX - c.left, e.clientY - c.top, v)
          if (velas === 'dedo' && Math.abs(v) > 0.35) motor.current?.sopla(Math.min(1.2, Math.abs(v)), Math.sign(v))
        }}>
          <canvas ref={lienzo} className="cielo" aria-hidden="true" />
          <div ref={refCarga} className="carga" aria-hidden="true">{carga}</div>
          <canvas ref={tinta} className="tinta" aria-hidden="true" />

          <h1 className="leido">{evento.mensaje}</h1>
          <p className="baja" data-ver={(aviso.escrito && en === 0) || (aviso.llena && en === 1) || undefined} aria-hidden="true">Sigue bajando</p>

          <div className="escena" inert={en !== 1} data-ver={en === 1 || undefined}>
            <h2 className="leido">¿Qué se te olvida?</h2>
            <button ref={toque} type="button" className="bola" onClick={toca} aria-label="Tocar la recordadora" />
            <div className="pie" key={fase}>
              {fase === 'dormida' && <><p>Si se llena de humo rojo, algo se te ha pasado.</p><Placa onClick={despierta}>Despertar la recordadora</Placa></>}
              {fase === 'agita' && <p className="orden">Agita el móvil<small>o toca la bola</small></p>}
              {fase === 'toca' && <p className="orden">Toca la bola</p>}
              {fase === 'llena' && <p className="tarda">El humo no se irá hasta que digas si vienes.</p>}
            </div>
            <p className="leido" role="status">{aviso.llena ? `La bola se llena de humo rojo y aparece: Es el cumple de ${evento.nombre}` : ''}</p>
          </div>

          <div className="escena" inert={en !== 2} data-ver={en === 2 || undefined}>
            <h2 className="leido">Pide un deseo</h2>
            <button ref={v2} type="button" className="vela" onClick={() => enciende(0)} aria-label={`Encender la vela del ${String(evento.edad)[0]}`} />
            <button ref={v9} type="button" className="vela" onClick={() => enciende(1)} aria-label={`Encender la vela del ${String(evento.edad)[1]}`} />
            <div className="pie" key={velas} data-fase={velas} role="status">
              {velas === 'encender' && <p>Toca las velas para encenderlas.</p>}
              {velas === 'soplar' && <><p>Piénsalo bien, que solo hay uno.</p><Placa onClick={sopla}>Soplar las velas</Placa></>}
              {velas === 'oyendo' && <p className="orden">Sopla<small>Fuerte y cerca del móvil. El micrófono solo nota el aire, no graba nada.</small></p>}
              {velas === 'dedo' && <><p>Pasa el dedo rápido por encima, como si soplaras.</p><Placa onClick={() => motor.current?.apaga()}>Apagarlas</Placa></>}
              {velas === 'apagadas' && <>
                <p className="orden">{evento.que} en {evento.sitio}{direccion(evento) && <small>{direccion(evento)}.</small>}</p>
                {dicho ? <p className="luego">{cuandoEs(evento)}.{estado.cena.estado !== 'descartada' && ' Y si os animáis, luego cenamos.'}</p> : <><p className="luego">{cuandoEs(evento)}. </p><button type="button" className="hilo" onClick={() => viaja(document.getElementById('respuesta')!)}>Aún no has dicho si vienes</button></>}
              </>}
            </div>
          </div>
        </div>
        <div className="tramo antes" />
        <div ref={contenido} className="contenido">
          <Snitch secreto={evento.secreto} />
          {prensa && <Periodico p={prensa} />}
          <Mapa d={mapa} evento={evento} />
          <QueryClientProvider client={consultas}><Respuesta nombre={evento.nombre} inicial={estado} hueco={hueco} alConfirmar={alConfirmar} /></QueryClientProvider>
          <Demo pie alReiniciar={alReiniciar} />
        </div>
        <div className="tramo despues" />
      </section>
    </main>
  )
}
