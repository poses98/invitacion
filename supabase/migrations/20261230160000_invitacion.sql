-- Todo pasa por el servidor con la clave secreta (service_role).
-- RLS activado y SIN políticas: anon y authenticated (una sesión anónima lo es) no ven nada.

create table public.ajustes (
  id boolean primary key default true check (id),
  clave text check (clave is null or length(clave) between 3 and 60),
  tope timestamptz not null default now() + interval '60 days',
  cena text not null default 'abierta' check (cena in ('abierta', 'confirmada', 'descartada')),
  cena_hora text not null default '' check (length(cena_hora) <= 40),
  cena_sitio text not null default '' check (length(cena_sitio) <= 120),
  -- La forma la comprueba src/datos/reglas.ts al guardar y al leer. null = aún sin rellenar.
  evento jsonb check (evento is null or (jsonb_typeof(evento) = 'object' and length(evento::text) <= 4000))
);
insert into public.ajustes default values;

create table public.invitados (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (nombre = btrim(nombre) and length(nombre) between 1 and 40),
  mas_uno boolean not null default true,
  sesion uuid unique,
  creado timestamptz not null default now()
);
create unique index invitados_nombre on public.invitados (lower(nombre));

create table public.respuestas (
  invitado uuid primary key references public.invitados (id) on delete cascade,
  viene boolean not null,
  cena text not null check (cena in ('si', 'no', 'segun')),
  mas_nombre text not null default '' check (length(mas_nombre) <= 40),
  mas_cena text check (mas_cena in ('si', 'no', 'segun')),
  mensaje text not null default '' check (length(mensaje) <= 500),
  cambiado timestamptz not null default now(),
  check ((mas_nombre = '') = (mas_cena is null))
);

create table public.intentos (
  quien text primary key,
  n integer not null,
  desde timestamptz not null
);

alter table public.ajustes enable row level security;
alter table public.invitados enable row level security;
alter table public.respuestas enable row level security;
alter table public.intentos enable row level security;

-- Cuenta un intento y dice si aún se permite. Es una sola orden: no hay carrera.
create function public.apunta_intento(p_quien text, p_max integer, p_minutos integer) returns boolean
language sql set search_path = '' as $$
  insert into public.intentos as i (quien, n, desde) values (p_quien, 1, now())
  on conflict (quien) do update set
    n = case when i.desde < now() - make_interval(mins => p_minutos) then 1 else i.n + 1 end,
    desde = case when i.desde < now() - make_interval(mins => p_minutos) then now() else i.desde end
  returning n <= p_max;
$$;

create function public.olvida_intentos(p_quien text) returns void
language sql set search_path = '' as $$ delete from public.intentos where quien = p_quien; $$;

create function public.lee_ajustes() returns jsonb
language sql stable set search_path = '' as $$
  select to_jsonb(a) - 'id' - 'evento' || jsonb_build_object('cerrado', now() >= a.tope) from public.ajustes a;
$$;

-- Lo que ve un invitado: su ficha o, si aún no ha elegido, solo los nombres libres.
create function public.estado(p_sesion uuid) returns jsonb
language sql stable set search_path = '' as $$
  with yo as (
    select i.nombre, i.mas_uno, r.viene, r.cena, r.mas_nombre, r.mas_cena, r.mensaje, r.invitado is not null as contestado
    from public.invitados i left join public.respuestas r on r.invitado = i.id where i.sesion = p_sesion
  )
  select jsonb_build_object(
    'yo', (select jsonb_build_object('nombre', nombre, 'masUno', mas_uno, 'respuesta', case when contestado then
        jsonb_build_object('viene', viene, 'cena', cena, 'masNombre', mas_nombre, 'masCena', mas_cena, 'mensaje', mensaje) end) from yo),
    'libres', case when exists (select 1 from yo) then '[]'::jsonb else
      (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre) order by lower(nombre)), '[]') from public.invitados where sesion is null) end,
    'tope', a.tope, 'cerrado', now() >= a.tope,
    'cena', jsonb_build_object('estado', a.cena, 'hora', a.cena_hora, 'sitio', a.cena_sitio))
  from public.ajustes a;
$$;

-- Atómica: el update solo entra si el nombre sigue libre, y sesion es única.
create function public.reserva(p_invitado uuid, p_sesion uuid) returns text
language plpgsql set search_path = '' as $$
begin
  if now() >= (select tope from public.ajustes) then return 'cerrado'; end if;
  update public.invitados set sesion = p_sesion where id = p_invitado and sesion is null;
  return case when found then 'ok' else 'cogido' end;
exception when unique_violation then return 'ya_tienes';
end $$;

create function public.responde(p_sesion uuid, p jsonb) returns text
language plpgsql set search_path = '' as $$
declare v_id uuid; v_mas boolean; v_nom text;
begin
  select id, mas_uno into v_id, v_mas from public.invitados where sesion = p_sesion for update;
  if v_id is null then return 'sin_nombre'; end if;
  if now() >= (select tope from public.ajustes) then return 'cerrado'; end if;
  v_nom := case when v_mas then btrim(coalesce(p->>'masNombre', '')) else '' end;
  insert into public.respuestas (invitado, viene, cena, mas_nombre, mas_cena, mensaje, cambiado)
  values (v_id, (p->>'viene')::boolean, p->>'cena', v_nom, case when v_nom <> '' then coalesce(p->>'masCena', 'segun') end,
    btrim(coalesce(p->>'mensaje', '')), now())
  on conflict (invitado) do update set viene = excluded.viene, cena = excluded.cena, mas_nombre = excluded.mas_nombre,
    mas_cena = excluded.mas_cena, mensaje = excluded.mensaje, cambiado = excluded.cambiado;
  return 'ok';
end $$;

create function public.panel_datos() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('ajustes', public.lee_ajustes(), 'invitados', coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'nombre', i.nombre, 'masUno', i.mas_uno, 'cogido', i.sesion is not null,
      'respuesta', case when r.invitado is not null then jsonb_build_object('viene', r.viene, 'cena', r.cena, 'masNombre', r.mas_nombre,
        'masCena', r.mas_cena, 'mensaje', r.mensaje, 'cambiado', r.cambiado) end) order by lower(i.nombre))
    from public.invitados i left join public.respuestas r on r.invitado = i.id), '[]'));
$$;

-- Devuelve cuántos ha añadido; los repetidos se saltan.
create function public.panel_anade(p_nombres text[]) returns integer
language sql set search_path = '' as $$
  with n as (insert into public.invitados (nombre) select distinct on (lower(btrim(x))) btrim(x) from unnest(p_nombres) x where btrim(x) <> ''
    on conflict do nothing returning 1) select count(*)::integer from n;
$$;

create function public.panel_edita(p_id uuid, p_nombre text, p_mas_uno boolean) returns text
language plpgsql set search_path = '' as $$
begin
  update public.invitados set nombre = btrim(p_nombre), mas_uno = p_mas_uno where id = p_id;
  if not found then return 'no_existe'; end if;
  if not p_mas_uno then update public.respuestas set mas_nombre = '', mas_cena = null where invitado = p_id; end if;
  return 'ok';
exception when unique_violation then return 'repetido';
end $$;

create function public.panel_quita(p_id uuid) returns void
language sql set search_path = '' as $$ delete from public.invitados where id = p_id; $$;

-- Libera el nombre sin perder la respuesta.
create function public.panel_libera(p_id uuid) returns void
language sql set search_path = '' as $$ update public.invitados set sesion = null where id = p_id; $$;

create function public.panel_ajusta(p jsonb) returns void
language sql set search_path = '' as $$
  -- Clave a null = entrada libre, que es como viene.
  update public.ajustes set clave = case when p ? 'clave' then btrim(p->>'clave') else clave end, tope = coalesce((p->>'tope')::timestamptz, tope),
    cena = coalesce(p->>'cena', cena), cena_hora = coalesce(btrim(p->>'cena_hora'), cena_hora), cena_sitio = coalesce(btrim(p->>'cena_sitio'), cena_sitio)
  where id;
$$;

create function public.lee_evento() returns jsonb
language sql stable set search_path = '' as $$ select evento from public.ajustes; $$;

create function public.panel_evento(p jsonb) returns void
language sql set search_path = '' as $$ update public.ajustes set evento = nullif(p, 'null'::jsonb) where id; $$;

revoke all on public.ajustes, public.invitados, public.respuestas, public.intentos from public, anon, authenticated;
grant select, update on public.ajustes to service_role;
grant select, insert, update, delete on public.invitados, public.respuestas, public.intentos to service_role;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('apunta_intento','olvida_intentos','lee_ajustes','estado','reserva','responde','panel_datos','panel_anade','panel_edita','panel_quita','panel_libera','panel_ajusta','lee_evento','panel_evento')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
