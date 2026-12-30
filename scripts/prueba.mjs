/* npm run prueba (después de npm run build): recorre la web en los dos modos, con el mismo build.
   Producción se prueba contra un Supabase de mentira en memoria: nunca toca uno real, aunque haya .env.local. Necesita Edge o Chrome. */
import { spawn } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { CLAVES, supabaseFalso } from './supabase-falso.mjs'

mkdirSync('capturas', { recursive: true })
let fallos = 0
const ok = (n, v, x = '') => { if (!v) fallos++; console.log(v ? '✔' : '✘ FALLA', n, v ? '' : x) }
const ms = (n) => new Promise((r) => setTimeout(r, n))
const VACIAS = { SUPABASE_URL: '', SUPABASE_PUBLISHABLE_KEY: '', SUPABASE_SECRET_KEY: '', SECRETO: '', PANEL_CLAVE: '' }
async function sirve(puerto, env) {
  const p = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(puerto), '-H', '127.0.0.1'], { env: { ...process.env, ...VACIAS, ...env } })
  let texto = ''; p.stdout.on('data', (d) => (texto += d)); p.stderr.on('data', (d) => (texto += d))
  for (let i = 0; i < 80 && !/Ready/.test(texto); i++) await ms(150)
  return { url: `http://localhost:${puerto}`, registro: () => texto, para: () => p.kill() }
}
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }).catch(() => chromium.launch({ channel: 'chrome' }))
const MOVIL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }
async function pestana(ctx, url) {
  const p = await ctx.newPage(), mal = [], fuera = []
  p.setDefaultTimeout(9000)
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && mal.push(m.text())); p.on('pageerror', (e) => mal.push(String(e)))
  p.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) fuera.push(r.url()) })
  return Object.assign(p, { mal, fuera })
}
const vista = (p, v) => p.waitForSelector(`[data-vista=${v}]`)
async function responde(p, nombre, mas) {
  await p.evaluate(() => document.querySelector('#respuesta').scrollIntoView()); await ms(500)
  await p.click(`.nombres button[aria-label="${nombre}"]`); await vista(p, 'eres'); await p.click('.cuerpo .placa')
  await vista(p, 'viene'); await p.click('text="Sí, voy"'); await vista(p, 'cena'); await p.click('text="Según el plan"'); await vista(p, 'con')
  if (mas) { await p.click('text="Con acompañante"'); await vista(p, 'nombre'); await p.fill('#su', mas); await p.click('.cuerpo .placa'); await vista(p, 'sucena'); await p.click('.cuerpo .opciones >> text="Sí"') } else await p.click('text="Voy por mi cuenta"')
  await vista(p, 'mensaje'); await p.fill('#me', 'Hola <b>x</b>'); await p.click('.cuerpo .placa'); await vista(p, 'hecho')
}
const sube = (sel, p, color) => p.locator(sel).setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(color, 'base64') })
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg=='

async function demo() {
  const s = await sirve(3411, {}), U = s.url
  try {
    const c = await b.newContext(MOVIL), p = await pestana(c, U)
    await p.goto(U); await p.waitForSelector('.escenario[data-lista]')
    ok('demo: se entra sin contraseña', (await p.locator('#clave').count()) === 0)
    await responde(p, 'Abril Santos', 'Compañía Inventada'); await p.screenshot({ path: 'capturas/demo-hecho.png' })
    ok('demo: confirma y cuenta con acompañante', /Cuento contigo y con Compañía Inventada/.test(await p.textContent('[data-vista=hecho]')))
    ok('demo: se guarda en localStorage', (await p.evaluate(() => localStorage.getItem('invitacion-demo'))).includes('Compañía Inventada'))
    await p.reload(); await vista(p, 'hecho'); ok('demo: sigue ahí al recargar', true)
    const otro = await pestana(await b.newContext(MOVIL), U); await otro.goto(U); await vista(otro, 'quien')
    ok('demo: otra persona no ve nada de eso', (await otro.locator('.nombres button[aria-label="Abril Santos"]').count()) === 1)

    await p.evaluate(() => scrollTo(0, 0)); await ms(900); await p.screenshot({ path: 'capturas/demo-vuelve.png' })
    const x = await b.newContext({ ...MOVIL, permissions: ['geolocation'], geolocation: { latitude: 40.95935, longitude: -5.66632, accuracy: 10 } }), alli = await pestana(x, U)
    await alli.goto(U); await alli.waitForSelector('.escenario[data-lista]'); await alli.evaluate(() => document.querySelector('.mapa').scrollIntoView()); await alli.waitForSelector('text=Estás casi en la puerta'); await ms(1200)
    ok('demo: en la misma puerta el mapa no se rompe y no hay fugas', !alli.mal.length && !alli.fuera.length, alli.mal[0]); await x.close()

    await p.goto(U + '/panel'); await p.waitForSelector('.panel h1 small')
    ok('demo: el panel se abre sin contraseña y ve la respuesta', (await p.locator('summary:has-text("Abril Santos + Compañía Inventada")').count()) === 1)
    await p.fill('textarea:near(:text("Uno por línea"))', 'Nueva Una\nabril santos'); await p.click('text="Añadir"'); await ms(300)
    ok('demo: añade invitados y salta repetidos', (await p.textContent('.filtros button')).includes('29'))
    await p.fill('.evento [name=nombre]', 'Íñigo'); await p.fill('.evento [name=edad]', '47'); await p.fill('.evento [name=mensaje]', 'Venid a soplar cuarenta y siete velas'); await p.fill('.evento [name=lugar]', '')
    await sube('.evento input[type=file]', p, PNG); await p.click('.evento >> text="Poner esta foto"'); await p.waitForSelector('.evento >> text="Quitar la imagen"'); await p.click('text="Guardar el evento"'); await p.waitForSelector('.evento >> text=Guardado.')
    await p.locator('.prensa summary').first().click(); await p.locator('.prensa [name=titular]').first().fill('Titular cambiado'); await p.click('text="Guardar el periódico"'); await p.waitForSelector('.prensa >> text=Guardado.')
    await p.click('text="Hay cena"'); await ms(200); await p.screenshot({ path: 'capturas/demo-panel.png', fullPage: true })
    await p.goto(U); await p.waitForSelector('h1:has-text("cuarenta y siete")', { state: 'attached' }); await ms(1200); await p.screenshot({ path: 'capturas/demo-47.png' })
    ok('demo: la invitación cambia con el evento', (await p.locator('[aria-label="Encender la vela del 4"]').count()) === 1 && (await p.locator('.periodico h2:has-text("Titular cambiado")').count()) === 1)
    ok('demo: con otro sitio sale la dirección sin mapa', (await p.locator('.sin-dibujo h2').count()) === 1)
    await p.locator('.snitch').evaluate((e) => e.click()); await p.waitForSelector('.secreto img[src^="blob:"]'); ok('demo: la foto subida se ve', await p.locator('.secreto img').evaluate((i) => i.decode().then(() => i.naturalWidth > 100)))
    await p.click('text="Empezar de cero"'); await p.waitForSelector('h1:has-text("mis treinta")', { state: 'attached' }); await vista(p, 'quien')
    ok('demo: empezar de cero lo borra todo', (await p.evaluate(() => localStorage.getItem('invitacion-demo'))) === null)
    ok('demo: ninguna petición fuera de la web', !p.fuera.length && !otro.fuera.length, p.fuera.join())
    ok('demo: ni un aviso en la consola', !p.mal.length && !otro.mal.length, [...p.mal, ...otro.mal].join(' | '))
    const api = await Promise.all([['yo', 'GET'], ['panel', 'GET'], ['panel', 'POST'], ['entrar', 'POST'], ['panel/medio', 'POST'], ['panel/entrar', 'POST']].map(([r, method]) => fetch(`${U}/api/${r}`, { method })))
    ok('demo: las rutas de Supabase no existen', api.every((r) => r.status === 404)); ok('demo: el servidor no se queja', !/warn|error|supabase/i.test(s.registro()), s.registro())
  } catch (e) { ok('demo: llega al final', false, String(e).slice(0, 500)) }
  s.para()
}

async function produccion() {
  const f = await supabaseFalso(3420), env = { SUPABASE_URL: f.url, SUPABASE_PUBLISHABLE_KEY: CLAVES.publica, SUPABASE_SECRET_KEY: CLAVES.secreta, PANEL_CLAVE: 'panel-de-prueba' }, s = await sirve(3412, env), U = s.url
  const pon = (r, method, cuerpo, h = {}) => fetch(U + r, { method, headers: { 'content-type': 'application/json', ...h }, body: cuerpo && JSON.stringify(cuerpo) })
  try {
    let h = await (await fetch(U)).text(); ok('producción: sin rellenar lo dice, sin datos de la demo', h.includes('Aún no está lista') && !/Caldero|Búho/.test(h)); ok('producción: no se indexa', /noindex/.test(h))
    ok('producción: panel sin contraseña → 401', (await fetch(U + '/api/panel')).status === 401 && (await pon('/api/panel', 'POST', { que: 'quita' })).status === 401 && (await pon('/api/panel/medio', 'POST')).status === 401)
    const c = await b.newContext(MOVIL), p = await pestana(c, U); await p.goto(U + '/panel'); await p.fill('[name=clave]', 'mala'); await p.click('button'); await p.waitForSelector('text=Contraseña incorrecta')
    await p.fill('[name=clave]', env.PANEL_CLAVE); await Promise.all([p.waitForNavigation(), p.click('button')]); await p.waitForSelector('.panel h1 small')
    for (const [k, v] of Object.entries({ nombre: 'Berta', edad: '51', mensaje: 'Os espero en mi fiesta', que: 'Comida', sitio: 'Casa Berta', calle: 'Calle Falsa, 1', ciudad: 'Burgos', cuando: '2031-05-10T14:00', secreto: 'Chis' })) await p.fill(`.evento [name=${k}]`, v)
    await sube('.evento input[type=file]', p, PNG); await p.click('.evento >> text="Poner esta foto"'); await p.waitForSelector('.evento >> text="Quitar la imagen"')
    // Una foto del periódico aún sin guardar no se pierde al guardar el evento.
    await p.locator('.prensa summary').first().click(); await sube('.prensa input[type=file]', p, PNG); await p.click('.prensa >> text="Poner esta foto"'); await p.waitForSelector('.prensa >> text="Quitar la imagen"')
    await p.click('text="Guardar el evento"'); await p.waitForSelector('.evento >> text=Guardado.'); await ms(500); ok('producción: guardar el evento respeta la foto del periódico sin guardar', f.medios.size === 2)
    await p.click('text="Guardar el periódico"'); await p.waitForSelector('.prensa >> text=Guardado.'); await p.click('text="Quitar el periódico"'); await p.click('text="Pulsa otra vez: se borran las noticias"'); await p.waitForSelector('text=ya no lleva periódico'); ok('producción: al quitar el periódico se borra su foto y solo esa', f.medios.size === 1)
    await p.fill('textarea:near(:text("Uno por línea"))', 'Primera Persona, Segunda Persona'); await p.click('text="Añadir"'); await p.waitForSelector('summary:has-text("Segunda Persona")')
    const [fila] = await f.como('service_role', 'select evento, tope, clave from ajustes'); ok('producción: el evento queda en la base y el plazo lo sigue', fila.evento.nombre === 'Berta' && fila.tope.toISOString() === fila.evento.cuando); ok('producción: viene sin clave de entrada', fila.clave === null)

    const x = await b.newContext(MOVIL), q = await pestana(x, U); await q.goto(U); await q.waitForSelector('.escenario[data-lista]'); ok('producción: se entra sin clave y sin rastro de demo', (await q.locator('.demo, .es-demo, .periodico').count()) === 0 && (await q.textContent('h1')) === 'Os espero en mi fiesta')
    await responde(q, 'Primera Persona'); const [r] = await f.como('service_role', 'select r.*, i.nombre from respuestas r join invitados i on i.id = r.invitado'); ok('producción: la respuesta queda en la base', r.nombre === 'Primera Persona' && r.viene && r.cena === 'segun' && r.mensaje === 'Hola <b>x</b>')
    await q.reload(); await vista(q, 'hecho'); const otro = await pestana(await b.newContext(MOVIL), U); await otro.goto(U); await vista(otro, 'quien'); ok('producción: ese nombre ya no se ofrece a otros', (await otro.locator('.nombres button').count()) === 1)
    ok('producción: ni un aviso en la consola, ni peticiones del navegador a Supabase', ![q, otro].some((z) => z.mal.length || z.fuera.length), [...q.mal, ...otro.mal, ...q.fuera].join(' | '))

    const id = [...f.medios.keys()][0]; await p.fill('text=Clave para entrar', 'Árbol 7'); await p.click('form:has-text("Se puede contestar") > button'); await p.waitForSelector('text=Si la cambias')
    h = await (await fetch(U)).text(); ok('producción: con clave, la portada no cuenta nada', h.includes('¿Cuál es la clave?') && !/Berta|Burgos|Persona/.test(h))
    ok('producción: con clave, nombres, fotos y mapa → 401', (await Promise.all(['/api/yo', '/api/calles', `/api/medio/${id}`].map((r) => fetch(U + r)))).every((r) => r.status === 401))
    ok('producción: clave mala → 401', (await pon('/api/entrar', 'POST', { clave: 'nada' })).status === 401)
    const e = await pon('/api/entrar', 'POST', { clave: ' arbol7 ' }), galleta = e.headers.getSetCookie().map((v) => v.split(';')[0]).join('; '); ok('producción: clave buena, sin mirar tildes ni espacios', e.status === 200 && /HttpOnly/i.test(e.headers.get('set-cookie')))
    const t = await fetch(`${U}/api/medio/${id}`, { headers: { cookie: galleta, range: 'bytes=0-1' } }); ok('producción: con pase, la foto se ve, y a trozos', t.status === 206, `${t.status} ${id} ${await t.text()} ${s.registro().slice(-300)}`)
    ok('producción: petición desde otra web → 400', (await pon('/api/yo', 'POST', { id: '00000000-0000-4000-8000-000000000001' }, { cookie: galleta, origin: 'https://otra.example' })).status === 400)
    const v = []; for (let i = 0; i < 14; i++) v.push((await pon('/api/entrar', 'POST', { clave: 'mala' }, { 'x-real-ip': '203.0.113.9' })).status); ok('producción: a las 12 claves malas, se frena', v[11] === 401 && v[13] === 429, v.join())
    await p.fill('text=Clave para entrar', ''); await p.click('form:has-text("Se puede contestar") > button'); await p.waitForSelector('text=Sin clave, cualquiera'); ok('producción: la clave se puede quitar', (await (await fetch(U)).text()).includes('Berta'))

    const tablas = ['ajustes', 'invitados', 'respuestas', 'intentos', 'periodico'], nada = (z) => typeof z === 'string' && /permission denied/.test(z)
    ok('RLS: activado en todas las tablas y sin políticas', (await f.db.query("select count(*) filter (where relrowsecurity)::int si, count(*)::int n from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'")).rows.every((z) => z.si === 5 && z.n === 5) && !(await f.db.query('select 1 from pg_policies')).rows.length)
    ok('RLS: anónimos y sesiones no leen tablas ni llaman funciones', nada(await f.como('anon', "select panel_datos()")) && nada(await f.como('authenticated', 'select lee_evento()')) && nada(await f.como('anon', 'select lee_ajustes()')))
    for (const papel of ['anon', 'authenticated']) for (const z of tablas) if (!nada(await f.como(papel, `select * from ${z}`))) ok(`RLS: ${papel} no lee ${z}`, false)
    const js = readdirSync('.next/static', { recursive: true }).filter((z) => /\.js$/.test(z)).map((z) => readFileSync(`.next/static/${z}`, 'utf8')).join(); ok('las claves y sus nombres no están en el JavaScript público', !/SUPABASE_|sb_secret|PANEL_CLAVE|SECRETO/.test(js))

    await p.screenshot({ path: 'capturas/produccion-panel.png', fullPage: true }); await f.para()
    const k = await pestana(await b.newContext(MOVIL), U); await k.goto(U); await k.waitForSelector('text=Algo ha fallado'); await k.screenshot({ path: 'capturas/produccion-caida.png' }); ok('producción: con Supabase caído, error claro y nada de demo', !/Alex|Caldero/.test(await k.content()))
    ok('producción: caído, la API contesta 500 con un código', (await fetch(U + '/api/yo')).status === 500); await q.click('text="Cambiar la respuesta"').catch(() => {}); await q.click('text="No puedo"'); await vista(q, 'cena'); await q.click('.opciones >> text="No"'); await vista(q, 'mensaje'); await q.click('.cuerpo .placa'); await q.waitForSelector('.pasos .fallo:has-text("sigue aquí")'); ok('producción: caído al enviar, avisa y no pierde lo escrito', true)
  } catch (e) { ok('producción: llega al final', false, String(e).slice(0, 500) + s.registro().slice(-600)) }
  s.para()
}

async function aMedias() {
  const s = await sirve(3413, { SUPABASE_URL: 'https://ejemplo.supabase.co' }), h = await (await fetch(s.url)).text(); await ms(200)
  ok('a medias: arranca en demo y lo dice en el registro del servidor, sin claves', h.includes('mis treinta') && /a medias \(revisa SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY\)/.test(s.registro()), s.registro()); s.para()
}
await Promise.all([demo(), produccion(), aMedias()])
await b.close(); console.log(fallos ? `${fallos} fallos` : 'todo bien'); process.exit(fallos ? 1 : 0)
