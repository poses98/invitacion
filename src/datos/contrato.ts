/* Los tipos y el contrato que cumplen los dos proveedores de datos: Demo y Supabase.
   La interfaz solo habla con `Proveedor`; no sabe cuál tiene detrás. */
export type Modo = 'demo' | 'supabase'
export type Cena = 'si' | 'no' | 'segun'
export type EstadoCena = 'abierta' | 'confirmada' | 'descartada'

export type Medio = { tipo: 'foto' | 'video'; id: string; an: number; al: number }
export type Noticia = { id: string; entrada: string; titular: string; texto: string; medio: Medio | null; pie: string; recuadro: boolean }
/** La primera noticia es la portada. */
export type Prensa = { cabecera: string; faldon: string[]; noticias: Noticia[] }
/** `cuando` es un instante ISO; `lugar`, [latitud, longitud]. */
export type Evento = {
  nombre: string; edad: number; mensaje: string; que: string; sitio: string; calle: string; ciudad: string
  cuando: string; zona: string; lugar: [number, number] | null; secreto: { texto: string; medio: Medio | null }
}

export type Contesta = { viene: boolean; cena: Cena; masNombre: string; masCena: Cena | null; mensaje: string }
export type Estado = {
  yo: { nombre: string; masUno: boolean; respuesta: Contesta | null } | null
  libres: { id: string; nombre: string }[]; tope: string; cerrado: boolean
  cena: { estado: EstadoCena; hora: string; sitio: string }
}
/** Todo lo que hace falta para pintar la invitación. */
export type Invitacion = { evento: Evento; prensa: Prensa | null; estado: Estado }

export type Ajustes = { clave: string | null; tope: string; cena: EstadoCena; cena_hora: string; cena_sitio: string; cerrado: boolean }
export type Invitado = { id: string; nombre: string; masUno: boolean; cogido: boolean; respuesta: (Contesta & { cambiado: string }) | null }
export type DatosPanel = { ajustes: Ajustes; invitados: Invitado[]; evento: Evento | null; prensa: Prensa | null }
export type CambioAjustes = { clave?: string | null; tope?: string; cena?: EstadoCena; cena_hora?: string; cena_sitio?: string }
export type Accion =
  | { que: 'anade'; nombres: string[] } | { que: 'edita'; id: string; nombre: string; masUno: boolean }
  | { que: 'quita'; id: string } | { que: 'libera'; id: string }
  | { que: 'ajusta'; cambios: CambioAjustes } | { que: 'evento'; evento: Evento } | { que: 'prensa'; prensa: Prensa | null }

/** Los fallos llegan como Error con un código corto: 'red', 'cogido', 'cerrado', 'repetido'… */
export interface Proveedor {
  readonly modo: Modo
  /** Lo que este navegador tenga distinto de lo que ha pintado el servidor. Solo en la demo. */
  guardado(): Invitacion | null
  estado(): Promise<Estado>
  reserva(id: string): Promise<Estado>
  responde(r: Contesta): Promise<Estado>
  panel(): Promise<DatosPanel>
  haz(a: Accion): Promise<DatosPanel>
  sale(): Promise<void>
  /** Guarda una foto, o un vídeo con su foto, y devuelve su id. */
  sube(foto: Blob, video: Blob | null): Promise<string>
  /** Dónde está un fichero. */
  medio(id: string, que: 'foto' | 'video'): string | Promise<string>
  /** Vuelve al principio. Solo en la demo. */
  reinicia(): Promise<void>
}
