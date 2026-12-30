import { largo, type Pluma } from '@/motor/pluma'

/** La edad la escribe una luz solo con CSS, antes de que llegue nada de JavaScript. */
export function Carga({ pluma }: { pluma: Pluma }) {
  const c = pluma.textos.cifras, total = c.reduce((s, p) => s + p.w, 0) * 1000
  let t = 0, x = 0
  return (
    <svg viewBox={`0 -720 ${total.toFixed(0)} 780`}>
      {c.map((p, k) => {
        const g = pluma.glifos[p.l[0][0]], aqui = x; x += p.w * 1000
        return (
          <g key={k} transform={`translate(${aqui.toFixed(0)} 0)`}>
            <clipPath id={`c-${k}`}><path data-cifra={k} d={g.d} /></clipPath>
            <g clipPath={`url(#c-${k})`}>
              {g.t.map((q, i) => {
                const l = Math.ceil(largo(q)) + 2, d = Math.round(l * 0.34), a = t; t += d
                return <path key={i} data-ultimo={k === c.length - 1 && i === g.t.length - 1 ? '' : undefined} className="trazo" strokeWidth={g.g} strokeDasharray={l}
                  style={{ ['--l' as string]: l, animationDuration: `${d}ms`, animationDelay: `${a}ms` }} d={'M' + q.reduce((s, v, j) => s + (j ? (j % 2 ? ' ' : 'L') : '') + v, '')} />
              })}
            </g>
          </g>
        )
      })}
    </svg>
  )
}
