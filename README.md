# Invitation

Una invitación de cumpleaños que se recorre bajando: la edad escrita con luz, una bola que se llena de humo hasta que digas si vienes, un periódico inventado, un mapa con pisadas que salen de donde estás y dos velas que se apagan soplando al micrófono.

Next.js 16, React 19, WebGL y SVG. Funciona **sin configurar nada**; con Supabase guarda respuestas de verdad.

## Empezar

Hace falta Node 20.9 o más.

```bash
npm install
npm run dev
```

Abre http://localhost:3000 y, para el panel, http://localhost:3000/panel. Eso es el modo demo.

## Los dos modos

El modo se decide solo, al servir cada página, en [`src/servidor/modo.ts`](src/servidor/modo.ts): con las tres variables de Supabase y buena forma, producción; si no, demo.

| | Demo (por defecto) | Producción |
|---|---|---|
| Datos | Inventados, en [`src/datos/semilla.ts`](src/datos/semilla.ts) | Los tuyos, en Supabase |
| Confirmaciones | En el `localStorage` de cada visitante | En la base de datos |
| Fotos y vídeos subidos | En el `IndexedDB` del visitante | En un cajón privado de Supabase Storage |
| Panel | Abierto; cada visitante cambia solo su copia | Con contraseña |
| Entrada | Pública | Pública, o con clave si la pones en el panel |
| Volver a empezar | «Empezar de cero», al final de la página y en el panel | No existe |
| Si Supabase falla | No aplica: no se le llama nunca | Pantalla de error; nunca salen los datos de la demo |

Si rellenas solo parte de las variables de Supabase, la web arranca en demo y el servidor escribe en su registro cuáles faltan.

## Producción con Supabase

1. Crea un proyecto en [Supabase](https://supabase.com) solo para esto.
2. Aplica las tablas y la configuración (activa las sesiones anónimas, que hacen falta para elegir nombre):

   ```bash
   npx supabase login
   npx supabase link --project-ref TU_PROYECTO
   npx supabase db push
   npx supabase config push
   ```

3. Copia `.env.example` a `.env.local` y rellénalo:

   | Variable | Para qué | ¿Obligatoria? |
   |---|---|---|
   | `SUPABASE_URL` | Dirección del proyecto | Sí |
   | `SUPABASE_PUBLISHABLE_KEY` | Clave pública | Sí |
   | `SUPABASE_SECRET_KEY` | Clave secreta; solo la usa el servidor | Sí |
   | `PANEL_CLAVE` | Contraseña de `/panel`. Sin ella, el panel queda cerrado | Para usar el panel |
   | `SECRETO` | 32 caracteres al azar que firman las cookies | Recomendada |
   | `SITIO_URL` | Dirección pública, para la imagen al compartir. En Vercel se rellena sola | No |

4. Arranca, entra en `/panel` y rellena el evento y los nombres. Hasta entonces la portada dice «Aún no está lista».

**La clave de entrada viene desactivada.** Sin ella, cualquiera que tenga el enlace ve la invitación, el sitio y los nombres que quedan por elegir. Se pone y se quita en el panel, en «Entrada». Con clave, no se sirve nada sin ella: ni textos, ni fotos, ni mapa.

## Tu mapa

El mapa de la demo es de Salamanca. Si las coordenadas del evento no son las del mapa dibujado, sale solo la dirección. Para dibujar el tuyo (Python 3, sin instalar nada más):

```bash
python scripts/mapa.py --llegada 40.9593,-5.6663 --desde 40.9650,-5.6640 --nombre-desde "la Plaza Mayor" --ciudad Salamanca
```

`--llegada` tiene que coincidir con las coordenadas del evento. Reescribe `src/datos/mapa.json` y `mapa/calles.json.gz`, que van en el repositorio: si es público y el sitio es una casa, tenlo en cuenta. La ubicación de quien mira no sale de su móvil: la ruta se calcula allí.

## Desplegar en Vercel

Importa el repositorio y despliega, sin tocar nada más.

- **Demo pública:** no añadas ninguna variable de Supabase, ni a mano ni con la integración de Vercel.
- **Producción:** añade las variables de la tabla en Project Settings → Environment Variables y vuelve a desplegar.

Para tener las dos cosas, haz dos proyectos de Vercel con el mismo repositorio.

## Por dentro

```
src/datos/contrato.ts    tipos y la interfaz Proveedor, comunes a los dos modos
src/datos/reglas.ts      qué datos se aceptan; las usan el servidor y la demo
src/datos/demo.ts        proveedor Demo (navegador)
src/datos/supabase.ts    proveedor Supabase (navegador → /api)
src/datos/Datos.tsx      elige el proveedor; la interfaz solo usa useDatos()
src/servidor/            modo, sesiones y acceso a Supabase
src/motor/               animaciones, caligrafía, física y rutas
supabase/migrations/     tablas, funciones y permisos
```

**Seguridad en producción.** El navegador nunca habla con Supabase ni recibe sus claves. Todas las tablas tienen RLS activado y ninguna política: las claves públicas y las sesiones anónimas no pueden leer ni escribir nada, y el servidor entra con la clave secreta por funciones concretas. Los intentos de clave están limitados sin guardar IP.

## Comprobar

```bash
npm run tipos
npm run build
npm run prueba
```

`prueba` recorre los dos modos en un navegador (Edge o Chrome). Producción se prueba contra un Supabase simulado en memoria con las migraciones de verdad, así que nunca toca tu proyecto.

## Créditos

- Calles: © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia ODbL.
- Letras: Charm y Alegreya, licencia SIL Open Font License. Los trazos de `src/datos/pluma.json` salen de Charm con `scripts/pluma/`.
- Los dibujos de la demo se generan con `scripts/demo/dibujos.mjs`.
