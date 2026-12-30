/* Proveedor Supabase, el lado del navegador: habla con nuestro servidor (/api), y él con Supabase.
   Las claves nunca llegan aquí. */
import type { DatosPanel, Estado, Proveedor } from './contrato'
import { pide } from './pide'

export function proveedorSupabase(): Proveedor {
  return {
    modo: 'supabase',
    guardado: () => null,
    estado: () => pide<Estado>('/api/yo'),
    reserva: (id) => pide<Estado>('/api/yo', 'POST', { id }),
    responde: (r) => pide<Estado>('/api/yo', 'PUT', r),
    panel: () => pide<DatosPanel>('/api/panel'),
    haz: (a) => pide<DatosPanel>('/api/panel', 'POST', a),
    sale: () => pide<void>('/api/panel/entrar', 'DELETE'),
    async sube(foto, video) {
      const f = new FormData(); if (video) f.append('video', video); f.append('foto', foto)
      const r = await fetch('/api/panel/medio', { method: 'POST', body: f }); if (!r.ok) throw new Error('sube')
      return (await r.json()).id
    },
    medio: (id, que) => `/api/medio/${id}.${que}`,
    reinicia: async () => {},
  }
}
