import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { dentro, di } from '@/servidor/pase'

/** Las calles, para trazar la ruta en el propio móvil. Aquí no llega la ubicación de nadie. Sirve en los dos modos. */
export async function GET() {
  try {
    if (!(await dentro())) return di({ error: 'clave' }, 401)
    return new Response(new Uint8Array(gunzipSync(await readFile(join(process.cwd(), 'mapa', 'calles.json.gz')))), { headers: { 'content-type': 'application/json', 'cache-control': 'private, max-age=604800' } })
  } catch (e) { console.error('calles:', e instanceof Error ? e.message : e); return di({ error: 'servidor' }, 500) }
}
