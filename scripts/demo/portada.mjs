/* node scripts/demo/portada.mjs URL: saca de la demo la imagen que se ve al compartir el enlace. Sin nombre ni edad, para que valga a cualquiera. */
import { chromium } from 'playwright-core'
const url = process.argv[2] ?? 'http://localhost:3000', ms = (n) => new Promise((r) => setTimeout(r, n))
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1200, height: 630 } })
await p.goto(url); await ms(1800); await p.evaluate(() => scrollTo(0, innerHeight * 1.75)); await ms(3500)
await p.addStyleTag({ content: `.pie,.tinta,.baja,.atajo,.es-demo{visibility:hidden!important}
  .og{position:fixed;z-index:99;left:70px;top:64px;color:#f6e2b0;text-shadow:0 2px 18px #04100f} .og b{display:block;font:700 124px/.98 var(--pluma)}
  .og svg{display:block;margin-top:34px;width:270px;overflow:visible} .og text{text-shadow:none;font:900 58px var(--libro);letter-spacing:7px;fill:#2a1c0c}` })
await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', `<div class="og"><b>Estás<br>invitado</b><svg viewBox="0 0 270 104">
  <path fill="#efdcae" stroke="#5b4420" stroke-width="2" d="M16 2H254Q256 14 268 16V88Q256 90 254 102H16Q14 90 2 88V16Q14 14 16 2Z"/><path fill="none" stroke="#8a6a35" stroke-width="2" d="M23 9H247Q250 20 261 23V81Q250 84 247 95H23Q20 84 9 81V23Q20 20 23 9Z"/>
  <text x="138" y="71" text-anchor="middle">RSVP</text></svg></div>`))
await ms(500); await p.screenshot({ path: 'src/app/opengraph-image.jpg', type: 'jpeg', quality: 84 }); await b.close()
