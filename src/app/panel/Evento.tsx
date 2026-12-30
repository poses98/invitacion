'use client'
import { useState } from 'react'
import type { Evento } from '@/datos/contrato'
import { limpiaEvento, TOPE } from '@/datos/reglas'
import { PonMedio } from './Medio'

type Borrador = Omit<Evento, 'edad' | 'cuando' | 'lugar'> & { edad: string; cuando: string; lugar: string }
/** Para <input type="datetime-local">, en la hora de este móvil. */
export const local = (iso: string) => { const d = new Date(iso); return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) }
const abre = (e: Evento | null): Borrador => e
  ? { ...e, edad: String(e.edad), cuando: local(e.cuando), lugar: e.lugar?.join(', ') ?? '' }
  : { nombre: '', edad: '', mensaje: '', que: '', sitio: '', calle: '', ciudad: '', cuando: '', zona: '', lugar: '', secreto: { texto: '', medio: null } }

export function EditaEvento({ evento, mapaDe, guarda, espera }: { evento: Evento | null; mapaDe: number[]; guarda: (e: Evento, bien: () => void) => void; espera: boolean }) {
  const [b, setB] = useState(() => abre(evento)), [dice, setDice] = useState(''), [subiendo, setSubiendo] = useState(false), pon = (p: Partial<Borrador>) => { setDice(''); setB((x) => ({ ...x, ...p })) }
  const l = b.lugar.split(',').map((x) => (x.trim() ? Number(x) : NaN)), lugar = l.length === 2 && l.every(Number.isFinite) ? l : null
  const conMapa = lugar && Math.abs(lugar[0] - mapaDe[0]) < 0.0006 && Math.abs(lugar[1] - mapaDe[1]) < 0.0008
  const campo = (k: 'nombre' | 'que' | 'sitio' | 'calle' | 'ciudad', t: string, max: number, ej = '') => <label>{t}<input name={k} value={b[k]} maxLength={max} placeholder={ej} onChange={(e) => pon({ [k]: e.target.value })} /></label>
  return (
    <form className="evento" onSubmit={(x) => {
      x.preventDefault()
      // Con otra hora se guarda también en qué zona se ha escrito.
      const cambia = !evento || b.cuando !== local(evento.cuando), zona = cambia ? Intl.DateTimeFormat().resolvedOptions().timeZone : b.zona
      const e = limpiaEvento({ ...b, lugar, zona, cuando: cambia ? (b.cuando ? new Date(b.cuando).toISOString() : '') : evento.cuando })
      if (b.lugar.trim() && !lugar) return setDice('Las coordenadas van así: 40.9593, -5.6663')
      if (!e) return setDice('Falta algo: nombre, edad de dos cifras, mensaje, sitio y fecha.')
      guarda(e, () => { setB(abre(e)); setDice('Guardado. Se ve al recargar la web.') })
    }}>
      {campo('nombre', 'De quién es el cumple', TOPE.nombre)}
      <label>Cuántos cumple<input name="edad" inputMode="numeric" maxLength={2} value={b.edad} onChange={(e) => pon({ edad: e.target.value.replace(/\D/g, '') })} /></label>
      <label>Mensaje del principio<textarea name="mensaje" rows={3} maxLength={TOPE.portada} value={b.mensaje} onChange={(e) => pon({ mensaje: e.target.value })} /></label>
      {campo('que', 'Qué es', TOPE.que, 'Merienda')}{campo('sitio', 'Sitio', TOPE.sitio)}{campo('calle', 'Calle', TOPE.calle)}{campo('ciudad', 'Ciudad', TOPE.ciudad)}
      <label>Día y hora<input name="cuando" type="datetime-local" value={b.cuando} onChange={(e) => pon({ cuando: e.target.value })} /></label>
      <label>Coordenadas (opcional)<input name="lugar" value={b.lugar} placeholder="40.9593, -5.6663" onChange={(e) => pon({ lugar: e.target.value })} /></label>
      {!conMapa && <p>El mapa dibujado es de otro sitio, así que saldrá solo la dirección. Para dibujar el tuyo: scripts/mapa.py.</p>}
      <label>Lo que dice el secreto de la bola con alas<textarea name="secreto" rows={2} maxLength={TOPE.secreto} value={b.secreto.texto} onChange={(e) => pon({ secreto: { ...b.secreto, texto: e.target.value } })} /></label>
      <PonMedio soloFoto sube={setSubiendo} m={b.secreto.medio} pon={(medio) => pon({ secreto: { ...b.secreto, medio } })} />
      <button disabled={espera || subiendo}>{espera ? 'Guardando…' : 'Guardar el evento'}</button><p role="status">{dice}</p>
    </form>
  )
}
