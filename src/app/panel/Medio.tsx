'use client'
import { useEffect, useRef, useState } from 'react'
import type { Medio } from '@/datos/contrato'
import { useDatos, useMedio } from '@/datos/Datos'

const FORMAS: [string, number, number][] = [['Apaisada', 5, 4], ['Ancha', 16, 10], ['Cuadrada', 1, 1], ['Vertical', 4, 5]]
/** La foto o el vídeo que hay puesto, con botones para cambiarlo o quitarlo. */
export function PonMedio({ m, pon, sube, soloFoto }: { m: Medio | null; pon: (m: Medio | null) => void; sube: (si: boolean) => void; soloFoto?: boolean }) {
  const [fichero, setFichero] = useState<File | null>(null), src = useMedio(m), forma = m ? { aspectRatio: `${m.an} / ${m.al}` } : undefined
  if (fichero) return <EditaMedio key={fichero.name + fichero.lastModified} fichero={fichero} alSubir={sube} alDejar={() => setFichero(null)} alPoner={(x) => { pon(x); setFichero(null) }} />
  return (
    <div className="medio">
      {m && (m.tipo === 'video' ? <video key={m.id} src={src} style={forma} muted loop autoPlay playsInline aria-label="Vídeo puesto" /> : <img src={src} style={forma} alt="Foto puesta" />)}
      <label>{m ? 'Cambiar ' : 'Poner '}{soloFoto ? 'la foto' : 'la foto o el vídeo'}<input type="file" accept={soloFoto ? 'image/*' : 'image/*,video/*'} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFichero(f) }} /></label>
      {m && <button type="button" onClick={() => pon(null)}>Quitar la imagen</button>}
    </div>
  )
}
/** Encuadra una foto o un trozo de vídeo aquí mismo: sube solo eso, sin sonido y sin los datos que guarda el móvil (como la ubicación). */
function EditaMedio({ fichero, alSubir, alPoner, alDejar }: { fichero: File; alSubir: (si: boolean) => void; alPoner: (m: Medio) => void; alDejar: () => void }) {
  const datos = useDatos()
  const esVideo = fichero.type.startsWith('video/'), v = useRef<HTMLVideoElement>(null), im = useRef<HTMLImageElement>(null), l = useRef<HTMLCanvasElement>(null), fijo = useRef(false)
  const [url, setUrl] = useState(''), [largo, setLargo] = useState(0), [estado, setEstado] = useState(''), [ocupado, setOcupado] = useState(false)
  const [a, setA] = useState({ forma: 0, ini: 0, dura: 4, zoom: 1, x: 50, y: 50 }), ajuste = useRef(a); ajuste.current = a
  const [, an, al] = FORMAS[a.forma], W = esVideo ? 560 : 900, H = Math.round((W * al) / an / 2) * 2
  useEffect(() => { const u = URL.createObjectURL(fichero); setUrl(u); return () => URL.revokeObjectURL(u) }, [fichero])
  useEffect(() => {
    let id = 0
    const pinta = () => {
      id = requestAnimationFrame(pinta)
      const q = v.current, i = im.current, c = l.current?.getContext('2d'); if (!c) return
      const o = q ?? i, [ow, oh] = q ? [q.videoWidth, q.videoHeight] : i?.complete ? [i.naturalWidth, i.naturalHeight] : [0, 0]
      if (!o || !ow || (q && q.readyState < 2)) return
      const { ini, dura, zoom, x, y } = ajuste.current, { width: w0, height: h0 } = c.canvas
      if (q && !fijo.current && (q.currentTime > ini + dura || q.currentTime < ini - 0.2 || q.ended)) { q.currentTime = ini; void q.play().catch(() => {}) }
      const e = Math.min(ow / w0, oh / h0) / zoom, w = w0 * e, h = h0 * e
      c.drawImage(o, ((ow - w) * x) / 100, ((oh - h) * y) / 100, w, h, 0, 0, w0, h0)
    }
    pinta(); return () => cancelAnimationFrame(id)
  }, [])
  async function graba(): Promise<Blob> {
    const q = v.current!, c = l.current!
    const tipo = typeof MediaRecorder === 'undefined' || !c.captureStream ? undefined : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t))
    if (!tipo) throw new Error('navegador')
    const s = c.captureStream(24), g = new MediaRecorder(s, { mimeType: tipo, videoBitsPerSecond: 1_500_000 }), trozos: Blob[] = []
    g.ondataavailable = (e) => { if (e.data.size) trozos.push(e.data) }
    const fin = new Promise<void>((ok, mal) => { g.onstop = () => ok(); g.onerror = () => mal(new Error('graba')) })
    g.start(); await new Promise((r) => setTimeout(r, ajuste.current.dura * 1000)); g.stop(); await fin; s.getTracks().forEach((t) => t.stop()); q.pause()
    return new Blob(trozos, { type: tipo })
  }
  async function sube() {
    alSubir(true); setOcupado(true); setEstado(esVideo ? 'Recortando: no salgas de aquí…' : 'Subiendo…')
    try {
      const q = v.current
      if (q) {
        fijo.current = true; q.pause(); await new Promise<void>((ok) => { q.addEventListener('seeked', () => ok(), { once: true }); q.currentTime = ajuste.current.ini + 0.001 })
        await q.play(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      }
      const foto = await new Promise<Blob | null>((r) => l.current!.toBlob(r, 'image/jpeg', 0.8)), video = q ? await graba() : null
      setEstado('Subiendo…')
      alPoner({ tipo: esVideo ? 'video' : 'foto', id: await datos.sube(foto!, video), an: W, al: H })
    } catch (e) {
      setEstado((e as Error).message === 'navegador' ? 'Este navegador no sabe recortar vídeo. Prueba con Chrome o Safari al día.' : 'No se ha podido subir. Prueba otra vez.')
      fijo.current = false; setOcupado(false)
    } finally { alSubir(false) }
  }
  const mal = () => setEstado('Este archivo no se puede abrir aquí. Prueba con otro.')
  const desliza = (k: 'ini' | 'dura' | 'zoom' | 'x' | 'y', n: string, min: number, max: number, paso: number, dice = '') => <label>{n} <output>{dice}</output><input type="range" min={min} max={max} step={paso} value={a[k]} disabled={ocupado} onChange={(e) => setA({ ...a, [k]: +e.target.value })} /></label>
  return (
    <div className="medio">
      {url && (esVideo
        ? <video ref={v} className="fuente" src={url} muted playsInline autoPlay preload="auto" aria-hidden="true" onError={mal} onLoadedMetadata={(e) => { const t = e.currentTarget.duration, n = Number.isFinite(t) ? t : 0; setLargo(n); setA((x) => ({ ...x, dura: Math.min(4, Math.max(1, Math.floor(n || 4))) })) }} />
        : <img ref={im} className="fuente" src={url} alt="" onError={mal} />)}
      <canvas ref={l} width={W} height={H} aria-label="Así se verá" />
      <div className="filtros" role="group" aria-label="Forma">{FORMAS.map(([n], i) => <button key={n} type="button" aria-pressed={a.forma === i} disabled={ocupado} onClick={() => setA({ ...a, forma: i })}>{n}</button>)}</div>
      {esVideo && <>{desliza('ini', 'Empieza en', 0, Math.max(0, +(largo - a.dura).toFixed(1)), 0.1, `${a.ini.toFixed(1)} s`)}{desliza('dura', 'Dura', 1, Math.max(1, Math.min(8, Math.floor(largo || 8))), 0.5, `${a.dura} s`)}</>}
      {desliza('zoom', 'Zoom', 1, 3, 0.05, `× ${a.zoom.toFixed(2)}`)}{desliza('x', 'Izquierda o derecha', 0, 100, 1)}{desliza('y', 'Arriba o abajo', 0, 100, 1)}
      <div className="fila"><button type="button" className="fuerte" disabled={ocupado} onClick={sube}>{ocupado ? 'Un momento…' : esVideo ? 'Poner este trozo' : 'Poner esta foto'}</button><button type="button" disabled={ocupado} onClick={alDejar}>Dejarlo</button></div>
      <p role="status">{estado}</p>
    </div>
  )
}
