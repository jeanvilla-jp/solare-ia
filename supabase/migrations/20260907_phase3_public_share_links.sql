-- SOLARE IA — Fase 3
-- Enlaces públicos revocables de solo lectura, sin cuenta.

create table if not exists public.board_shares (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null unique references public.boards(id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(32),'hex'),
  is_active boolean not null default false,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint board_shares_token_format check (token ~ '^[0-9a-f]{64}$')
);

create index if not exists board_shares_active_token_idx
  on public.board_shares(token) where is_active;

alter table public.board_shares enable row level security;
revoke all on table public.board_shares from anon;
grant select,insert,update,delete on table public.board_shares to authenticated;

drop policy if exists board_shares_select_owner on public.board_shares;
create policy board_shares_select_owner on public.board_shares for select to authenticated
using (exists(select 1 from public.boards b where b.id=board_shares.board_id and b.owner_id=(select auth.uid())));

drop policy if exists board_shares_insert_owner on public.board_shares;
create policy board_shares_insert_owner on public.board_shares for insert to authenticated
with check(created_by=(select auth.uid()) and exists(select 1 from public.boards b where b.id=board_shares.board_id and b.owner_id=(select auth.uid())));

drop policy if exists board_shares_update_owner on public.board_shares;
create policy board_shares_update_owner on public.board_shares for update to authenticated
using(exists(select 1 from public.boards b where b.id=board_shares.board_id and b.owner_id=(select auth.uid())))
with check(created_by=(select auth.uid()) and exists(select 1 from public.boards b where b.id=board_shares.board_id and b.owner_id=(select auth.uid())));

drop policy if exists board_shares_delete_owner on public.board_shares;
create policy board_shares_delete_owner on public.board_shares for delete to authenticated
using(exists(select 1 from public.boards b where b.id=board_shares.board_id and b.owner_id=(select auth.uid())));

create or replace function private.public_share_board_id()
returns uuid language sql stable security definer set search_path='' as $$
  select bs.board_id from public.board_shares bs
  where bs.is_active
    and bs.token=coalesce(current_setting('app.solare_share_token',true),'')
  limit 1;
$$;

create or replace function private.public_share_allows_page(target_page_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.pages p
    where p.id=target_page_id and p.board_id=private.public_share_board_id());
$$;

create or replace function private.public_share_allows_section(target_section_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.sections s join public.pages p on p.id=s.page_id
    where s.id=target_section_id and p.board_id=private.public_share_board_id());
$$;

revoke all on function private.public_share_board_id() from public;
revoke all on function private.public_share_allows_page(uuid) from public;
revoke all on function private.public_share_allows_section(uuid) from public;
grant usage on schema private to anon,authenticated;
grant execute on function private.public_share_board_id() to anon,authenticated;
grant execute on function private.public_share_allows_page(uuid) to anon,authenticated;
grant execute on function private.public_share_allows_section(uuid) to anon,authenticated;

grant select on table public.boards to anon;
grant select on table public.pages to anon;
grant select on table public.sections to anon;
grant select on table public.section_tags to anon;
grant select on table public.connections to anon;
grant select on table public.notes to anon;

drop policy if exists boards_select_public_share on public.boards;
create policy boards_select_public_share on public.boards for select to anon
using(id=(select private.public_share_board_id()));

drop policy if exists pages_select_public_share on public.pages;
create policy pages_select_public_share on public.pages for select to anon
using(board_id=(select private.public_share_board_id()));

drop policy if exists sections_select_public_share on public.sections;
create policy sections_select_public_share on public.sections for select to anon
using((select private.public_share_allows_page(page_id)));

drop policy if exists section_tags_select_public_share on public.section_tags;
create policy section_tags_select_public_share on public.section_tags for select to anon
using((select private.public_share_allows_section(section_id)));

drop policy if exists connections_select_public_share on public.connections;
create policy connections_select_public_share on public.connections for select to anon
using(board_id=(select private.public_share_board_id()));

drop policy if exists notes_select_public_share on public.notes;
create policy notes_select_public_share on public.notes for select to anon
using(board_id=(select private.public_share_board_id()));

create or replace function public.enable_board_share(p_board_id uuid)
returns public.board_shares language plpgsql security invoker set search_path='public','auth','extensions' as $$
declare uid uuid:=auth.uid(); result public.board_shares;
begin
  if uid is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not exists(select 1 from public.boards b where b.id=p_board_id and b.owner_id=uid) then
    raise exception 'only_owner_can_share' using errcode='42501';
  end if;
  insert into public.board_shares(board_id,created_by,is_active)
  values(p_board_id,uid,true)
  on conflict(board_id) do update set is_active=true,updated_at=now()
  returning * into result;
  return result;
end;
$$;

create or replace function public.disable_board_share(p_board_id uuid)
returns public.board_shares language plpgsql security invoker set search_path='public','auth' as $$
declare uid uuid:=auth.uid(); result public.board_shares;
begin
  if uid is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not exists(select 1 from public.boards b where b.id=p_board_id and b.owner_id=uid) then
    raise exception 'only_owner_can_share' using errcode='42501';
  end if;
  update public.board_shares set is_active=false,updated_at=now()
  where board_id=p_board_id returning * into result;
  return result;
end;
$$;

create or replace function public.rotate_board_share(p_board_id uuid)
returns public.board_shares language plpgsql security invoker set search_path='public','auth','extensions' as $$
declare uid uuid:=auth.uid(); result public.board_shares;
begin
  if uid is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not exists(select 1 from public.boards b where b.id=p_board_id and b.owner_id=uid) then
    raise exception 'only_owner_can_share' using errcode='42501';
  end if;
  update public.board_shares
  set token=encode(extensions.gen_random_bytes(32),'hex'),is_active=true,updated_at=now()
  where board_id=p_board_id returning * into result;
  if result.id is null then
    insert into public.board_shares(board_id,created_by,is_active)
    values(p_board_id,uid,true) returning * into result;
  end if;
  return result;
end;
$$;

revoke all on function public.enable_board_share(uuid) from public,anon;
revoke all on function public.disable_board_share(uuid) from public,anon;
revoke all on function public.rotate_board_share(uuid) from public,anon;
grant execute on function public.enable_board_share(uuid) to authenticated;
grant execute on function public.disable_board_share(uuid) to authenticated;
grant execute on function public.rotate_board_share(uuid) to authenticated;

create or replace function public.get_public_board_snapshot(p_token text)
returns jsonb language plpgsql security invoker set search_path='public','pg_temp' as $$
declare
  token_value text:=lower(trim(coalesce(p_token,'')));
  shared_board_id uuid;
  board_json jsonb;
  pages_json jsonb;
  sections_json jsonb;
  tags_json jsonb;
  connections_json jsonb;
  notes_json jsonb;
begin
  if token_value !~ '^[0-9a-f]{64}$' then return null; end if;
  perform set_config('app.solare_share_token',token_value,true);
  shared_board_id:=private.public_share_board_id();
  if shared_board_id is null then return null; end if;

  select jsonb_build_object(
    'id',b.id,'title',b.title,'cam_x',b.cam_x,'cam_y',b.cam_y,'cam_zoom',b.cam_zoom,
    'theme_primary',b.theme_primary,'theme_secondary',b.theme_secondary,
    'theme_accent',b.theme_accent,'theme_canvas',b.theme_canvas,'updated_at',b.updated_at)
  into board_json from public.boards b where b.id=shared_board_id;
  if board_json is null then return null; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'board_id',p.board_id,'title',p.title,'x',p.x,'y',p.y,'color',p.color,
    'created_at',p.created_at,'updated_at',p.updated_at) order by p.created_at),'[]'::jsonb)
  into pages_json from public.pages p where p.board_id=shared_board_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',s.id,'page_id',s.page_id,'title',s.title,'description_html',s.description_html,
    'assignee',s.assignee,'color',s.color,'position',s.position,'starred',s.starred,'watching',s.watching)
    order by s.position,s.created_at),'[]'::jsonb)
  into sections_json from public.sections s join public.pages p on p.id=s.page_id
  where p.board_id=shared_board_id;

  select coalesce(jsonb_agg(jsonb_build_object('section_id',st.section_id,'tag',st.tag)
    order by st.created_at),'[]'::jsonb)
  into tags_json from public.section_tags st join public.sections s on s.id=st.section_id
  join public.pages p on p.id=s.page_id where p.board_id=shared_board_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',c.id,'board_id',c.board_id,'from_section_id',c.from_section_id,'to_section_id',c.to_section_id)
    order by c.created_at),'[]'::jsonb)
  into connections_json from public.connections c where c.board_id=shared_board_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',n.id,'board_id',n.board_id,'x',n.x,'y',n.y,'text',n.text) order by n.created_at),'[]'::jsonb)
  into notes_json from public.notes n where n.board_id=shared_board_id;

  return jsonb_build_object('board',board_json,'pages',pages_json,'sections',sections_json,
    'tags',tags_json,'connections',connections_json,'notes',notes_json);
end;
$$;

revoke all on function public.get_public_board_snapshot(text) from public;
grant execute on function public.get_public_board_snapshot(text) to anon,authenticated;
