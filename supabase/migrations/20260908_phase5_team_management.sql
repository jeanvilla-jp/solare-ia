-- SOLARE IA Phase 5: secure team management for already-registered users

create or replace function private.resolve_team_invitee(p_team_id uuid,p_email text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare caller_id uuid:=auth.uid(); clean_email text:=lower(trim(coalesce(p_email,''))); target_user_id uuid;
begin
  if caller_id is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not exists(select 1 from public.teams t where t.id=p_team_id and t.owner_id=caller_id) then raise exception 'only_team_owner_can_invite' using errcode='42501'; end if;
  if clean_email='' or clean_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'invalid_email' using errcode='22023'; end if;
  select u.id into target_user_id from auth.users u where lower(u.email)=clean_email and u.email_confirmed_at is not null limit 1;
  if target_user_id is null then raise exception 'user_not_registered' using errcode='P0001'; end if;
  return target_user_id;
end;$$;

create or replace function private.team_member_directory(p_team_id uuid)
returns table(member_user_id uuid,member_role text,full_name text,email text,joined_at timestamptz)
language plpgsql security definer set search_path=''
as $$
declare caller_id uuid:=auth.uid();
begin
  if caller_id is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not exists(select 1 from public.team_members tm where tm.team_id=p_team_id and tm.user_id=caller_id) then raise exception 'team_membership_required' using errcode='42501'; end if;
  return query select tm.user_id,tm.role,coalesce(nullif(trim(p.full_name),''),split_part(coalesce(u.email,'Usuario'),'@',1))::text,u.email::text,tm.created_at from public.team_members tm join auth.users u on u.id=tm.user_id left join public.profiles p on p.id=tm.user_id where tm.team_id=p_team_id order by case when tm.role='owner' then 0 else 1 end,tm.created_at;
end;$$;

revoke all on function private.resolve_team_invitee(uuid,text) from public,anon;
revoke all on function private.team_member_directory(uuid) from public,anon;
grant execute on function private.resolve_team_invitee(uuid,text) to authenticated;
grant execute on function private.team_member_directory(uuid) to authenticated;

create or replace function public.create_team(p_name text)
returns public.teams language plpgsql security invoker set search_path='public','auth'
as $$
declare caller_id uuid:=auth.uid(); clean_name text:=trim(coalesce(p_name,'')); created_team public.teams;
begin
  if caller_id is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if char_length(clean_name)<1 or char_length(clean_name)>120 then raise exception 'invalid_team_name' using errcode='22023'; end if;
  insert into public.teams(name,owner_id) values(clean_name,caller_id) returning * into created_team;
  return created_team;
end;$$;

create or replace function public.add_team_member_by_email(p_team_id uuid,p_email text)
returns public.team_members language plpgsql security invoker set search_path='public','auth','private'
as $$
declare target_user_id uuid; membership public.team_members;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  target_user_id:=private.resolve_team_invitee(p_team_id,p_email);
  if target_user_id=auth.uid() then select * into membership from public.team_members where team_id=p_team_id and user_id=target_user_id; return membership; end if;
  insert into public.team_members(team_id,user_id,role) values(p_team_id,target_user_id,'member') on conflict(team_id,user_id) do update set role=case when public.team_members.role='owner' then 'owner' else 'member' end returning * into membership;
  return membership;
end;$$;

create or replace function public.get_team_members(p_team_id uuid)
returns table(member_user_id uuid,member_role text,full_name text,email text,joined_at timestamptz)
language sql security invoker set search_path='public','private'
as $$ select * from private.team_member_directory(p_team_id); $$;

create or replace function public.remove_team_member(p_team_id uuid,p_user_id uuid)
returns boolean language plpgsql security invoker set search_path='public','auth'
as $$
declare deleted_count integer;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not private.is_team_owner(p_team_id) then raise exception 'only_team_owner_can_remove_members' using errcode='42501'; end if;
  if exists(select 1 from public.teams t where t.id=p_team_id and t.owner_id=p_user_id) then raise exception 'team_owner_membership_required' using errcode='42501'; end if;
  delete from public.team_members where team_id=p_team_id and user_id=p_user_id;
  get diagnostics deleted_count=row_count;
  return deleted_count>0;
end;$$;

create or replace function public.rename_team(p_team_id uuid,p_name text)
returns public.teams language plpgsql security invoker set search_path='public','auth'
as $$
declare clean_name text:=trim(coalesce(p_name,'')); updated_team public.teams;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if char_length(clean_name)<1 or char_length(clean_name)>120 then raise exception 'invalid_team_name' using errcode='22023'; end if;
  update public.teams set name=clean_name,updated_at=now() where id=p_team_id and owner_id=auth.uid() returning * into updated_team;
  if updated_team.id is null then raise exception 'only_team_owner_can_rename' using errcode='42501'; end if;
  return updated_team;
end;$$;

revoke all on function public.create_team(text) from public,anon;
revoke all on function public.add_team_member_by_email(uuid,text) from public,anon;
revoke all on function public.get_team_members(uuid) from public,anon;
revoke all on function public.remove_team_member(uuid,uuid) from public,anon;
revoke all on function public.rename_team(uuid,text) from public,anon;
grant execute on function public.create_team(text) to authenticated;
grant execute on function public.add_team_member_by_email(uuid,text) to authenticated;
grant execute on function public.get_team_members(uuid) to authenticated;
grant execute on function public.remove_team_member(uuid,uuid) to authenticated;
grant execute on function public.rename_team(uuid,text) to authenticated;
grant select,insert,update,delete on table public.teams to authenticated;
grant select,insert,update,delete on table public.team_members to authenticated;
