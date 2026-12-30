/** Habla con nuestro servidor. Los fallos llegan como un código corto: 'red', 'cogido', 'cerrado'… */
export async function pide<T>(url: string, method = 'GET', cuerpo?: unknown): Promise<T> {
  let r: Response
  try { r = await fetch(url, { method, cache: 'no-store', headers: cuerpo ? { 'content-type': 'application/json' } : undefined, body: cuerpo ? JSON.stringify(cuerpo) : undefined, signal: AbortSignal.timeout(12000) }) } catch { throw new Error('red') }
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.error ?? 'servidor')
  return j as T
}
