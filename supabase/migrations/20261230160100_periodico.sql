-- Periódico editable desde el panel. contenido a null = la web no lleva periódico.
-- La forma la comprueba el servidor (src/datos/reglas.ts) al guardar y al leer.
create table public.periodico (
  id boolean primary key default true check (id),
  contenido jsonb check (contenido is null or (jsonb_typeof(contenido) = 'object' and length(contenido::text) <= 60000))
);
insert into public.periodico default values;
alter table public.periodico enable row level security;

create function public.lee_periodico() returns jsonb
language sql stable set search_path = '' as $$ select contenido from public.periodico; $$;

create function public.panel_periodico(p jsonb) returns void
language sql set search_path = '' as $$ update public.periodico set contenido = nullif(p, 'null'::jsonb) where id; $$;

revoke all on public.periodico from public, anon, authenticated;
grant select, update on public.periodico to service_role;
revoke execute on function public.lee_periodico(), public.panel_periodico(jsonb) from public, anon, authenticated;
grant execute on function public.lee_periodico(), public.panel_periodico(jsonb) to service_role;

-- Cajón privado y sin políticas: solo entra el servidor. (En la base de las pruebas no existe storage.)
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('medios', 'medios', false, 5242880, array['video/mp4', 'video/webm', 'image/jpeg', 'image/webp', 'image/png']) on conflict (id) do nothing;
  end if;
end $$;
