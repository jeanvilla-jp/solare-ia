-- SOLARE IA — Fase 2
-- Aislamiento por usuario + proyectos compartidos por equipo.

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  created_at timestamptz not null default now(),
  primary key (team_id,user_id)
);

alter table public.boards add column if not exists visibility text not null default 'private';
alter table public.boards add column if not exists team_id uuid null references public.teams(id) on delete set null;

alter table public.boards drop constraint if exists boards_visibility_check;
alter table public.boards add constraint boards_visibility_check check (visibility in ('private','team'));

alter table public.boards drop constraint if exists boards_visibility_team_consistency;
alter table public.boards add constraint boards_visibility_team_consistency check (
  (visibility='private' and team_id is null)
  or (visibility='team' and team_id is not null)
);

-- Al añadir visibility con DEFAULT 'private', los proyectos existentes quedan
-- privados automáticamente. No hacemos UPDATE masivo para que esta migración
-- sea segura si se vuelve a ejecutar cuando ya existan proyectos de equipo.

create index if not exists team_members_user_id_idx on public.team_members(user_id);
create index if not exists boards_team_id_idx on public.boards(team_id) where team_id is not null;
create index if not exists boards_owner_id_idx on public.boards(owner_id);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;

grant select,insert,update,delete on public.teams to authenticated;
grant select,insert,update,delete on public.team_members to authenticated;

create or replace function private.is_team_member(target_team_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from public.team_members tm
    where tm.team_id=target_team_id and tm.user_id=(select auth.uid())
  );
$$;

create or replace function private.is_team_owner(target_team_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from public.teams t
    where t.id=target_team_id and t.owner_id=(select auth.uid())
  );
$$;

revoke all on function private.is_team_member(uuid) from public;
revoke all on function private.is_team_owner(uuid) from public;
grant execute on function private.is_team_member(uuid) to authenticated;
grant execute on function private.is_team_owner(uuid) to authenticated;

drop policy if exists teams_select_member on public.teams;
create policy teams_select_member on public.teams for select to authenticated
using(owner_id=(select auth.uid()) or private.is_team_member(id));

drop policy if exists teams_insert_owner on public.teams;
create policy teams_insert_owner on public.teams for insert to authenticated
with check(owner_id=(select auth.uid()));

drop policy if exists teams_update_owner on public.teams;
create policy teams_update_owner on public.teams for update to authenticated
using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));

drop policy if exists teams_delete_owner on public.teams;
create policy teams_delete_owner on public.teams for delete to authenticated
using(owner_id=(select auth.uid()));

drop policy if exists team_members_select_team on public.team_members;
create policy team_members_select_team on public.team_members for select to authenticated
using(
  user_id=(select auth.uid())
  or private.is_team_owner(team_id)
  or private.is_team_member(team_id)
);

drop policy if exists team_members_insert_owner on public.team_members;
create policy team_members_insert_owner on public.team_members for insert to authenticated
with check(private.is_team_owner(team_id));

drop policy if exists team_members_update_owner on public.team_members;
create policy team_members_update_owner on public.team_members for update to authenticated
using(private.is_team_owner(team_id)) with check(private.is_team_owner(team_id));

drop policy if exists team_members_delete_owner on public.team_members;
create policy team_members_delete_owner on public.team_members for delete to authenticated
using(private.is_team_owner(team_id));

create or replace function private.sync_team_owner_membership()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.team_members(team_id,user_id,role)
  values(new.id,new.owner_id,'owner')
  on conflict(team_id,user_id) do update set role='owner';
  return new;
end;
$$;
revoke all on function private.sync_team_owner_membership() from public;

drop trigger if exists on_team_created_sync_owner on public.teams;
create trigger on_team_created_sync_owner
after insert on public.teams
for each row execute function private.sync_team_owner_membership();

create or replace function private.guard_team_owner_membership()
returns trigger language plpgsql security definer set search_path=public as $$
declare
  owner_uid uuid;
  target_team_id uuid;
begin
  if tg_op='DELETE' then
    target_team_id:=old.team_id;
  else
    target_team_id:=new.team_id;
  end if;

  select owner_id into owner_uid
  from public.teams
  where id=target_team_id;

  if tg_op='DELETE' then
    if old.user_id=owner_uid then
      raise exception 'team_owner_membership_required' using errcode='42501';
    end if;
    return old;
  end if;

  if new.user_id=owner_uid then
    new.role:='owner';
  elsif new.role='owner' then
    new.role:='member';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_team_owner_membership() from public;

drop trigger if exists guard_team_owner_membership on public.team_members;
create trigger guard_team_owner_membership
before insert or update or delete on public.team_members
for each row execute function private.guard_team_owner_membership();

create or replace function private.can_view_board(target_board_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from public.boards b
    where b.id=target_board_id and (
      (b.visibility='private' and b.owner_id=(select auth.uid()))
      or (b.visibility='team' and b.team_id is not null and private.is_team_member(b.team_id))
    )
  );
$$;

create or replace function private.can_edit_board(target_board_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1 from public.boards b
    where b.id=target_board_id and (
      (b.visibility='private' and b.owner_id=(select auth.uid()))
      or (b.visibility='team' and b.team_id is not null and private.is_team_member(b.team_id))
    )
  );
$$;

create or replace function private.can_comment_board(target_board_id uuid)
returns boolean language sql stable security definer set search_path=public as $$
  select private.can_edit_board(target_board_id);
$$;

revoke all on function private.can_view_board(uuid) from public;
revoke all on function private.can_edit_board(uuid) from public;
revoke all on function private.can_comment_board(uuid) from public;
grant execute on function private.can_view_board(uuid) to authenticated;
grant execute on function private.can_edit_board(uuid) to authenticated;
grant execute on function private.can_comment_board(uuid) to authenticated;

drop policy if exists boards_select_access on public.boards;
drop policy if exists boards_select_owner_direct on public.boards;
create policy boards_select_access on public.boards for select to authenticated
using(private.can_view_board(id));

drop policy if exists boards_insert_authenticated_owner on public.boards;
create policy boards_insert_authenticated_owner on public.boards for insert to authenticated
with check(
  owner_id=(select auth.uid()) and (
    (visibility='private' and team_id is null)
    or (visibility='team' and team_id is not null and private.is_team_member(team_id))
  )
);

drop policy if exists boards_update_owner_or_editor on public.boards;
drop policy if exists boards_update_owner_or_team on public.boards;
drop policy if exists boards_update_access on public.boards;
create policy boards_update_access on public.boards for update to authenticated
using(private.can_edit_board(id)) with check(private.can_edit_board(id));

drop policy if exists boards_delete_owner on public.boards;
create policy boards_delete_owner on public.boards for delete to authenticated
using(owner_id=(select auth.uid()));

create or replace function private.guard_board_scope_update()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'board_owner_immutable' using errcode='42501';
  end if;

  if new.visibility is distinct from old.visibility or new.team_id is distinct from old.team_id then
    if old.owner_id is distinct from (select auth.uid()) then
      raise exception 'only_owner_can_change_project_scope' using errcode='42501';
    end if;

    if new.visibility='team' then
      if new.team_id is null or not private.is_team_member(new.team_id) then
        raise exception 'owner_must_be_team_member' using errcode='42501';
      end if;
    elsif new.visibility='private' then
      new.team_id:=null;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_board_scope_update() from public;

drop trigger if exists guard_board_scope_update on public.boards;
create trigger guard_board_scope_update
before update on public.boards
for each row execute function private.guard_board_scope_update();

-- RPC seguro: el botón actual sigue creando Privado por defecto.
drop function if exists public.create_board(text);
create or replace function public.create_board(
  p_title text default 'Sin título',
  p_visibility text default 'private',
  p_team_id uuid default null
)
returns public.boards
language plpgsql
security invoker
set search_path=public,auth
as $$
declare
  uid uuid:=auth.uid();
  created_board public.boards;
  clean_visibility text:=lower(coalesce(nullif(trim(p_visibility),''),'private'));
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode='42501';
  end if;
  if clean_visibility not in ('private','team') then
    raise exception 'invalid_visibility' using errcode='22023';
  end if;

  if clean_visibility='private' then
    p_team_id:=null;
  elsif p_team_id is null or not private.is_team_member(p_team_id) then
    raise exception 'team_membership_required' using errcode='42501';
  end if;

  insert into public.boards(owner_id,title,visibility,team_id)
  values(uid,coalesce(nullif(trim(p_title),''),'Sin título'),clean_visibility,p_team_id)
  returning * into created_board;
  return created_board;
end;
$$;
revoke all on function public.create_board(text,text,uuid) from public;
grant execute on function public.create_board(text,text,uuid) to authenticated;

-- Preparado para la UI de equipos de Fase 5.
create or replace function public.set_board_scope(
  p_board_id uuid,
  p_visibility text,
  p_team_id uuid default null
)
returns public.boards
language plpgsql
security invoker
set search_path=public,auth
as $$
declare
  current_board public.boards;
  clean_visibility text:=lower(coalesce(nullif(trim(p_visibility),''),'private'));
begin
  select * into current_board from public.boards where id=p_board_id;
  if not found or current_board.owner_id is distinct from auth.uid() then
    raise exception 'only_owner_can_change_project_scope' using errcode='42501';
  end if;

  if clean_visibility='private' then
    update public.boards set visibility='private',team_id=null
    where id=p_board_id returning * into current_board;
  elsif clean_visibility='team' then
    if p_team_id is null or not private.is_team_member(p_team_id) then
      raise exception 'team_membership_required' using errcode='42501';
    end if;
    update public.boards set visibility='team',team_id=p_team_id
    where id=p_board_id returning * into current_board;
  else
    raise exception 'invalid_visibility' using errcode='22023';
  end if;
  return current_board;
end;
$$;
revoke all on function public.set_board_scope(uuid,text,uuid) from public;
grant execute on function public.set_board_scope(uuid,text,uuid) to authenticated;
