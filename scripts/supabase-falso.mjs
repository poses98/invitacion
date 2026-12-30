/* Un Supabase de mentira, en memoria, para las pruebas: ejecuta supabase/migrations en un Postgres dentro de Node (PGlite)
   y contesta a lo que usa la web: funciones, sesión anónima y el cajón de ficheros. Exige las claves, como el de verdad. */
import { PGlite } from '@electric-sql/pglite'
import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'

export const CLAVES = { publica: 'sb_publishable_prueba', secreta: 'sb_secret_prueba' }
const CAJON = '/storage/v1/object/'

export async function supabaseFalso(puerto) {
  const db = new PGlite(), medios = new Map(), vistas = []
  await db.exec('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; grant usage on schema public to anon, authenticated, service_role;')
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))

  async function contesta(q, r) {
    const trozos = []
    for await (const c of q) trozos.push(c)
    const cuerpo = Buffer.concat(trozos), ruta = new URL(q.url, 'http://x').pathname
    const di = (estado, j) => { r.writeHead(estado, { 'content-type': 'application/json' }); r.end(JSON.stringify(j)) }
    vistas.push(`${q.method} ${ruta}`)
    if (ruta === '/auth/v1/signup') {
      if (q.headers.apikey !== CLAVES.publica) return di(401, {})
      return di(200, { access_token: 'x.e30.x', token_type: 'bearer', expires_in: 3600, refresh_token: 'x', user: { id: randomUUID(), aud: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } })
    }
    if (q.headers.apikey !== CLAVES.secreta) return di(401, { message: 'clave' })
    const fn = /^\/rest\/v1\/rpc\/([a-z_]+)$/.exec(ruta)?.[1]
    if (fn) {
      const a = JSON.parse(cuerpo.toString() || '{}'), k = Object.keys(a)
      await db.exec('set role service_role')
      const { rows } = await db.query(`select public.${fn}(${k.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as v`, k.map((n) => a[n]))
      return di(200, rows[0].v)
    }
    if (ruta === `${CAJON}list/medios`) return di(200, [...medios.keys()].map((name) => ({ name })))
    if (ruta === `${CAJON}medios`) { for (const n of JSON.parse(cuerpo.toString()).prefixes) medios.delete(n); return di(200, []) }
    const nombre = ruta.startsWith(`${CAJON}medios/`) ? ruta.slice(CAJON.length + 7) : ''
    if (nombre && q.method === 'POST') { medios.set(nombre, cuerpo); return di(200, { Key: nombre, Id: nombre }) }
    if (medios.has(nombre)) { r.writeHead(200, { 'content-type': 'application/octet-stream' }); return r.end(medios.get(nombre)) }
    return di(404, { message: 'no está' })
  }

  const s = createServer((q, r) => { contesta(q, r).catch((e) => { r.writeHead(500, { 'content-type': 'application/json' }); r.end(JSON.stringify({ message: String(e) })) }) })
  await new Promise((ok) => s.listen(puerto, '127.0.0.1', ok))
  /** Consulta como otro papel, para comprobar los permisos. Devuelve las filas o el texto del fallo. */
  const como = async (papel, sql) => {
    try { await db.exec(`set role ${papel}`); return (await db.query(sql)).rows } catch (e) { return String(e.message) } finally { await db.exec('reset role') }
  }
  return { url: `http://127.0.0.1:${puerto}`, medios, vistas, db, como, para: () => new Promise((ok) => { s.closeAllConnections(); s.close(ok) }) }
}
