-- SOLARE IA Phase 9 — project-scoped collaboration permissions
alter table public.board_members drop constraint if exists board_members_role_check;
alter table public.board_members add constraint board_members_role_check check (role in ('none','viewer','commenter','editor'));
create index if not exists board_members_user_board_idx on public.board_members(user_id, board_id);
create index if not exists board_members_board_role_idx on public.board_members(board_id, role);

create or replace function private.board_access_role(target_board_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when b.owner_id=(select auth.uid()) then 'owner'
    when bm.role is not null then bm.role
    when b.visibility='team' and b.team_id is not null and exists(
      select 1 from public.team_members tm where tm.team_id=b.team_id and tm.user_id=(select auth.uid())
    ) then 'viewer'
    else null
  end
  from public.boards b
  left join public.board_members bm on bm.board_id=b.id and bm.user_id=(select auth.uid())
  where b.id=target_board_id limit 1;
$$;
create or replace function private.can_view_board(target_board_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select coalesce(private.board_access_role(target_board_id) in ('owner','editor','commenter','viewer'),false); $$;
create or replace function private.can_edit_board(target_board_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select coalesce(private.board_access_role(target_board_id) in ('owner','editor'),false); $$;
create or replace function private.can_comment_board(target_board_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select coalesce(private.board_access_role(target_board_id) in ('owner','editor','commenter'),false); $$;

create or replace function private.board_collaborator_directory(target_board_id uuid)
returns table(member_user_id uuid,full_name text,email text,avatar_url text,access_role text,is_owner boolean,is_team_member boolean)
language plpgsql stable security definer set search_path='' as $$
begin
  if (select auth.uid()) is null or not private.can_view_board(target_board_id) then raise exception 'board_access_required' using errcode='42501'; end if;
  return query
  with target as (select b.id,b.owner_id,b.visibility,b.team_id from public.boards b where b.id=target_board_id),
  people as (
    select t.owner_id as user_id from target t
    union select bm.user_id from public.board_members bm where bm.board_id=target_board_id
    union select tm.user_id from target t join public.team_members tm on t.visibility='team' and tm.team_id=t.team_id
  )
  select p.user_id,coalesce(nullif(pr.full_name,''),split_part(au.email,'@',1),'Usuario')::text,au.email::text,pr.avatar_url::text,
    case when p.user_id=t.owner_id then 'owner' when bm.role is not null then bm.role when t.visibility='team' and tm.user_id is not null then 'viewer' else 'none' end::text,
    (p.user_id=t.owner_id),(tm.user_id is not null)
  from people p cross join target t
  left join auth.users au on au.id=p.user_id left join public.profiles pr on pr.id=p.user_id
  left join public.board_members bm on bm.board_id=t.id and bm.user_id=p.user_id
  left join public.team_members tm on tm.team_id=t.team_id and tm.user_id=p.user_id
  order by (p.user_id=t.owner_id) desc,coalesce(pr.full_name,au.email,''),p.user_id;
end; $$;

create or replace function public.get_board_collaborators(p_board_id uuid)
returns table(member_user_id uuid,full_name text,email text,avatar_url text,access_role text,is_owner boolean,is_team_member boolean)
language sql security invoker set search_path='public','private' as $$ select * from private.board_collaborator_directory(p_board_id); $$;
create or replace function public.get_my_board_role(p_board_id uuid) returns text language sql stable security invoker set search_path='public','private' as $$ select private.board_access_role(p_board_id); $$;
create or replace function public.set_board_member_role(p_board_id uuid,p_user_id uuid,p_role text)
returns text language plpgsql security invoker set search_path='public','private','auth' as $$
declare uid uuid:=auth.uid(); b public.boards; clean_role text:=lower(coalesce(trim(p_role),'')); target_name text;
begin
  if uid is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  select * into b from public.boards where id=p_board_id;
  if b.id is null or b.owner_id<>uid then raise exception 'only_board_owner_can_manage_permissions' using errcode='42501'; end if;
  if p_user_id=b.owner_id then raise exception 'owner_permission_is_fixed' using errcode='22023'; end if;
  if clean_role not in ('none','viewer','commenter','editor') then raise exception 'invalid_board_role' using errcode='22023'; end if;
  if b.visibility='team' and not exists(select 1 from public.team_members tm where tm.team_id=b.team_id and tm.user_id=p_user_id) then raise exception 'target_must_be_team_member' using errcode='42501'; end if;
  if b.visibility='private' and not exists(select 1 from public.board_members bm where bm.board_id=b.id and bm.user_id=p_user_id) then raise exception 'target_not_project_member' using errcode='42501'; end if;
  insert into public.board_members(board_id,user_id,role) values(p_board_id,p_user_id,clean_role) on conflict(board_id,user_id) do update set role=excluded.role;
  select coalesce(nullif(pr.full_name,''),split_part(au.email,'@',1),'Usuario') into target_name from auth.users au left join public.profiles pr on pr.id=au.id where au.id=p_user_id;
  insert into public.notifications(user_id,type,title,body,actor_id,board_id,metadata) values(p_user_id,'permission','Acceso actualizado',case clean_role when 'editor' then 'Ahora puedes editar este proyecto.' when 'commenter' then 'Ahora puedes ver y comentar este proyecto.' when 'viewer' then 'Ahora tienes acceso de solo lectura a este proyecto.' else 'Tu acceso a este proyecto fue retirado.' end,uid,p_board_id,jsonb_build_object('role',clean_role,'member_name',coalesce(target_name,'Usuario')));
  return clean_role;
end; $$;

drop policy if exists board_members_select_access on public.board_members;
create policy board_members_select_access on public.board_members for select to authenticated using(user_id=(select auth.uid()) or exists(select 1 from public.boards b where b.id=board_id and b.owner_id=(select auth.uid())));
drop policy if exists board_members_insert_owner on public.board_members;
create policy board_members_insert_owner on public.board_members for insert to authenticated with check(exists(select 1 from public.boards b where b.id=board_id and b.owner_id=(select auth.uid())));
drop policy if exists board_members_update_owner on public.board_members;
create policy board_members_update_owner on public.board_members for update to authenticated using(exists(select 1 from public.boards b where b.id=board_id and b.owner_id=(select auth.uid()))) with check(exists(select 1 from public.boards b where b.id=board_id and b.owner_id=(select auth.uid())));
drop policy if exists board_members_delete_owner on public.board_members;
create policy board_members_delete_owner on public.board_members for delete to authenticated using(exists(select 1 from public.boards b where b.id=board_id and b.owner_id=(select auth.uid())));
revoke all on public.board_members from anon; grant select,insert,update,delete on public.board_members to authenticated;
revoke execute on function public.get_board_collaborators(uuid) from public,anon; grant execute on function public.get_board_collaborators(uuid) to authenticated;
revoke execute on function public.get_my_board_role(uuid) from public,anon; grant execute on function public.get_my_board_role(uuid) to authenticated;
revoke execute on function public.set_board_member_role(uuid,uuid,text) from public,anon; grant execute on function public.set_board_member_role(uuid,uuid,text) to authenticated;
notify pgrst,'reload schema';