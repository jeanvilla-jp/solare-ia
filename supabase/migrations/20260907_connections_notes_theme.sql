-- SOLARE IA — fase 2: conectores entre secciones, backlinks, notas adhesivas
-- y personalización de color por proyecto.
--
-- IMPORTANTE: esta migración debe aplicarla manualmente alguien con acceso al
-- proyecto de Supabase (SQL editor o `supabase db push`). Claude solo tiene la
-- clave pública/anon usada por el cliente (app.js) y no puede ejecutar DDL ni
-- inspeccionar el esquema real, así que este script fue escrito a partir de
-- las columnas que el cliente ya usa hoy (boards.owner_id, sections.id, etc.),
-- no de una introspección directa de la base.
--
-- Es aditivo e idempotente: no toca columnas existentes, no borra datos, y
-- puede ejecutarse más de una vez sin error. Hasta que se aplique, la app
-- sigue funcionando con normalidad (auth, dashboard, proyectos, tags,
-- comentarios) — los conectores/notas fallan de forma controlada (toast) y el
-- tema simplemente no persiste, ver app.js `schemaReady`.

-- 1) Conectores entre secciones. Los backlinks son esta misma tabla leída
--    desde el otro extremo (from/to), por eso comparten modelo de datos.
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  from_section_id uuid not null references public.sections(id) on delete cascade,
  to_section_id uuid not null references public.sections(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint connections_no_self_link check (from_section_id <> to_section_id)
);
-- Uniqueness no dirigida: A→B y B→A cuentan como la misma conexión.
create unique index if not exists connections_unique_undirected
  on public.connections (board_id, least(from_section_id, to_section_id), greatest(from_section_id, to_section_id));
alter table public.connections enable row level security;

-- 2) Notas adhesivas.
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  x double precision not null default 0,
  y double precision not null default 0,
  text text not null default '',
  created_at timestamptz not null default now()
);
alter table public.notes enable row level security;

-- 3) Tema por proyecto. Default = identidad SOLARE (#0067ff), igual que hoy
--    si nadie lo personaliza — no cambia el aspecto visual de ningún proyecto
--    existente al aplicar esta migración.
alter table public.boards
  add column if not exists theme_primary text not null default '#0067ff',
  add column if not exists theme_secondary text not null default '#3b82f6',
  add column if not exists theme_accent text not null default '#8b5cf6',
  add column if not exists theme_canvas text not null default '#ffffff';

-- 4) Políticas RLS: mismo patrón "dueño del proyecto" (boards.owner_id =
--    auth.uid()) que boards/pages/sections. Revisa el nombre si tu convención
--    actual de políticas es distinta — no tengo acceso para confirmarlo contra
--    el esquema real.
drop policy if exists connections_select_own on public.connections;
create policy connections_select_own on public.connections for select
  using (exists (select 1 from public.boards b where b.id = connections.board_id and b.owner_id = auth.uid()));
drop policy if exists connections_insert_own on public.connections;
create policy connections_insert_own on public.connections for insert
  with check (exists (select 1 from public.boards b where b.id = connections.board_id and b.owner_id = auth.uid()));
drop policy if exists connections_delete_own on public.connections;
create policy connections_delete_own on public.connections for delete
  using (exists (select 1 from public.boards b where b.id = connections.board_id and b.owner_id = auth.uid()));

drop policy if exists notes_select_own on public.notes;
create policy notes_select_own on public.notes for select
  using (exists (select 1 from public.boards b where b.id = notes.board_id and b.owner_id = auth.uid()));
drop policy if exists notes_insert_own on public.notes;
create policy notes_insert_own on public.notes for insert
  with check (exists (select 1 from public.boards b where b.id = notes.board_id and b.owner_id = auth.uid()));
drop policy if exists notes_update_own on public.notes;
create policy notes_update_own on public.notes for update
  using (exists (select 1 from public.boards b where b.id = notes.board_id and b.owner_id = auth.uid()));
drop policy if exists notes_delete_own on public.notes;
create policy notes_delete_own on public.notes for delete
  using (exists (select 1 from public.boards b where b.id = notes.board_id and b.owner_id = auth.uid()));
