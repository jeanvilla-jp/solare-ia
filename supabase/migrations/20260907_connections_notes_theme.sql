-- SOLARE IA: connectors, backlinks, sticky notes and per-project theme.
-- Applied to production Supabase on 2026-09-07.
-- Uses the existing SOLARE access model: private.can_view_board / private.can_edit_board.

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  from_section_id uuid not null references public.sections(id) on delete cascade,
  to_section_id uuid not null references public.sections(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint connections_no_self_link check (from_section_id <> to_section_id)
);

create unique index if not exists connections_unique_undirected
  on public.connections (
    board_id,
    least(from_section_id, to_section_id),
    greatest(from_section_id, to_section_id)
  );

alter table public.connections enable row level security;
grant select, insert, delete on table public.connections to authenticated;

drop policy if exists connections_select_access on public.connections;
create policy connections_select_access
on public.connections for select
to authenticated
using (private.can_view_board(board_id));

drop policy if exists connections_insert_editor on public.connections;
create policy connections_insert_editor
on public.connections for insert
to authenticated
with check (private.can_edit_board(board_id));

drop policy if exists connections_delete_editor on public.connections;
create policy connections_delete_editor
on public.connections for delete
to authenticated
using (private.can_edit_board(board_id));

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards(id) on delete cascade,
  x double precision not null default 0,
  y double precision not null default 0,
  text text not null default '',
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;
grant select, insert, update, delete on table public.notes to authenticated;

drop policy if exists notes_select_access on public.notes;
create policy notes_select_access
on public.notes for select
to authenticated
using (private.can_view_board(board_id));

drop policy if exists notes_insert_editor on public.notes;
create policy notes_insert_editor
on public.notes for insert
to authenticated
with check (private.can_edit_board(board_id));

drop policy if exists notes_update_editor on public.notes;
create policy notes_update_editor
on public.notes for update
to authenticated
using (private.can_edit_board(board_id))
with check (private.can_edit_board(board_id));

drop policy if exists notes_delete_editor on public.notes;
create policy notes_delete_editor
on public.notes for delete
to authenticated
using (private.can_edit_board(board_id));

alter table public.boards
  add column if not exists theme_primary text not null default '#0067ff',
  add column if not exists theme_secondary text not null default '#3b82f6',
  add column if not exists theme_accent text not null default '#8b5cf6',
  add column if not exists theme_canvas text not null default '#ffffff';
