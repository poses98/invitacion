'use client'
import type { CSSProperties } from 'react'
import type { Noticia, Prensa } from '@/datos/contrato'
import { useMedio } from '@/datos/Datos'
import { Foto } from './Foto'

function Medio({ n }: { n: Noticia }) {
  const m = n.medio, src = useMedio(m), foto = useMedio(m, 'foto')
  if (!m) return null
  const dice = n.pie || `Imagen de la noticia: ${n.titular || n.entrada}`
  return (
    <figure>
      <div className="marco" style={{ aspectRatio: `${m.an} / ${m.al}` }}>
        {m.tipo === 'video' ? <Foto video={src} foto={foto} an={m.an} al={m.al} dice={dice} /> : <img src={src} loading="lazy" alt={dice} />}
      </div>
      {n.pie && <figcaption>{n.pie}</figcaption>}
    </figure>
  )
}
/** Los textos llegan como datos, no en ningún .js público. */
export function Periodico({ p }: { p: Prensa }) {
  const letras = { ['--letras']: Math.max(12, p.cabecera.length) } as CSSProperties
  return (
    <article className="periodico">
      <header>
        <p className="cabecera" style={letras}>{p.cabecera}</p>
        <p className="faldon">{p.faldon.map((f, i) => <span key={i}>{f}</span>)}</p>
      </header>
      {p.noticias.map((n, i) => {
        const T = i ? 'h3' : 'h2'
        return (
          <section key={n.id + i} className={i ? 'noticia' : 'portada'} data-recuadro={n.recuadro || undefined} data-sin-foto={!n.medio || undefined}>
            {(n.entrada || n.titular) && <T>{n.entrada && <b>{n.entrada} </b>}{n.titular}</T>}
            <Medio n={n} />
            {n.texto && <div className="texto">{n.texto.split(/\n+/).map((x, j) => <p key={j}>{x}</p>)}</div>}
          </section>
        )
      })}
    </article>
  )
}
