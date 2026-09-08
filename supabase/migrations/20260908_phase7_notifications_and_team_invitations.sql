-- SOLARE IA — Phase 7: notifications, Team invitations and system announcements

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  inviter_id uuid not null references auth.users(id) on delete cascade,
  invitee_id uuid not null references auth.users(id) on delete cascade,
  invitee_email text not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (inviter_id <> invitee_id)
);

create unique index if not exists team_invitations_one_pending_idx on public.team_invitations(team_id,invitee_id) where status='pending';
create index if not exists team_invitations_invitee_created_idx on public.team_invitations(invitee_id,created_at desc);
create index if not exists team_invitations_team_created_idx on public.team_invitations(team_id,created_at desc);

alter table public.team_invitations enable row level security;
revoke all on public.team_invitations from anon;
revoke all on public.team_invitations from authenticated;
grant select on public.team_invitations to authenticated;

drop policy if exists team_invitations_select_participants on public.team_invitations;
create policy team_invitations_select_participants on public.team_invitations for select to authenticated
using (
  invitee_id=(select auth.uid())
  or exists(select 1 from public.teams t where t.id=team_invitations.team_id and t.owner_id=(select auth.uid()))
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('team_invite','comment','system')),
  title text not null,
  body text not null default '',
  actor_id uuid references auth.users(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  board_id uuid references public.boards(id) on delete set null,
  section_id uuid references public.sections(id) on delete set null,
  invitation_id uuid references public.team_invitations(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx on public.notifications(user_id,created_at desc);
create index if not exists notifications_user_unread_idx on public.notifications(user_id,created_at desc) where is_read=false;
create index if not exists notifications_invitation_idx on public.notifications(invitation_id) where invitation_id is not null;

alter table public.notifications enable row level security;
revoke all on public.notifications from anon;
revoke all on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated
using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create table if not exists public.system_announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null default '',
  is_active boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.system_announcements enable row level security;
revoke all on public.system_announcements from anon,authenticated;

create or replace function private.create_team_invitation(p_team_id uuid,p_email text)
returns public.team_invitations language plpgsql security definer set search_path=''
as $$
declare
  caller_id uuid:=auth.uid(); target_id uuid; clean_email text:=lower(trim(coalesce(p_email,'')));
  inv public.team_invitations; team_name text; inviter_name text;
begin
  if caller_id is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  if not exists(select 1 from public.teams t where t.id=p_team_id and t.owner_id=caller_id) then
    raise exception 'only_team_owner_can_invite' using errcode='42501';
  end if;
  target_id:=private.resolve_team_invitee(p_team_id,clean_email);
  if exists(select 1 from public.team_members tm where tm.team_id=p_team_id and tm.user_id=target_id) then
    raise exception 'already_team_member' using errcode='P0001';
  end if;
  select * into inv from public.team_invitations ti where ti.team_id=p_team_id and ti.invitee_id=target_id and ti.status='pending' order by ti.created_at desc limit 1;
  if found then return inv; end if;
  insert into public.team_invitations(team_id,inviter_id,invitee_id,invitee_email)
  values(p_team_id,caller_id,target_id,clean_email) returning * into inv;
  select t.name into team_name from public.teams t where t.id=p_team_id;
  select coalesce(nullif(trim(p.full_name),''),'Un usuario') into inviter_name from public.profiles p where p.id=caller_id;
  inviter_name:=coalesce(inviter_name,'Un usuario');
  insert into public.notifications(user_id,type,title,body,actor_id,team_id,invitation_id,metadata)
  values(target_id,'team_invite','Invitación a Team',inviter_name||' te invitó a '||coalesce(team_name,'un Team')||'.',caller_id,p_team_id,inv.id,
    jsonb_build_object('team_name',coalesce(team_name,''),'inviter_name',inviter_name));
  return inv;
end;$$;
revoke all on function private.create_team_invitation(uuid,text) from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.create_team_invitation(uuid,text) to authenticated;

create or replace function public.invite_team_member_by_email(p_team_id uuid,p_email text)
returns public.team_invitations language sql security invoker set search_path=''
as $$ select private.create_team_invitation(p_team_id,p_email); $$;
revoke all on function public.invite_team_member_by_email(uuid,text) from public,anon;
grant execute on function public.invite_team_member_by_email(uuid,text) to authenticated;

create or replace function private.respond_team_invitation(p_invitation_id uuid,p_accept boolean)
returns uuid language plpgsql security definer set search_path=''
as $$
declare caller_id uuid:=auth.uid(); inv public.team_invitations;
begin
  if caller_id is null then raise exception 'not_authenticated' using errcode='42501'; end if;
  select * into inv from public.team_invitations ti where ti.id=p_invitation_id for update;
  if not found or inv.invitee_id<>caller_id then raise exception 'invitation_not_found' using errcode='42501'; end if;
  if inv.status<>'pending' then raise exception 'invitation_already_resolved' using errcode='P0001'; end if;
  if p_accept then
    insert into public.team_members(team_id,user_id,role) values(inv.team_id,caller_id,'member') on conflict(team_id,user_id) do nothing;
    update public.team_invitations set status='accepted',responded_at=now() where id=inv.id;
  else
    update public.team_invitations set status='declined',responded_at=now() where id=inv.id;
  end if;
  update public.notifications set is_read=true where user_id=caller_id and invitation_id=inv.id;
  return inv.team_id;
end;$$;
revoke all on function private.respond_team_invitation(uuid,boolean) from public,anon;
grant execute on function private.respond_team_invitation(uuid,boolean) to authenticated;

create or replace function public.accept_team_invitation(p_invitation_id uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.respond_team_invitation(p_invitation_id,true); $$;
revoke all on function public.accept_team_invitation(uuid) from public,anon;
grant execute on function public.accept_team_invitation(uuid) to authenticated;

create or replace function public.decline_team_invitation(p_invitation_id uuid)
returns uuid language sql security invoker set search_path=''
as $$ select private.respond_team_invitation(p_invitation_id,false); $$;
revoke all on function public.decline_team_invitation(uuid) from public,anon;
grant execute on function public.decline_team_invitation(uuid) to authenticated;

revoke execute on function public.add_team_member_by_email(uuid,text) from public,anon,authenticated;

create or replace function private.notify_new_comment()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_board_id uuid; v_owner_id uuid; v_visibility text; v_team_id uuid; v_board_title text; v_section_title text;
  v_author_name text:=coalesce(nullif(trim(new.author_name),''),'Invitado'); recipient uuid;
begin
  select b.id,b.owner_id,b.visibility,b.team_id,b.title,s.title into v_board_id,v_owner_id,v_visibility,v_team_id,v_board_title,v_section_title
  from public.sections s join public.pages p on p.id=s.page_id join public.boards b on b.id=p.board_id where s.id=new.section_id;
  if v_board_id is null then return new; end if;
  for recipient in
    select distinct x.user_id from (
      select v_owner_id as user_id
      union all
      select tm.user_id from public.team_members tm where v_visibility='team' and tm.team_id=v_team_id
    ) x where x.user_id is not null and (new.author_id is null or x.user_id<>new.author_id)
  loop
    insert into public.notifications(user_id,type,title,body,actor_id,team_id,board_id,section_id,metadata)
    values(recipient,'comment','Nuevo comentario',v_author_name||' comentó en “'||coalesce(v_section_title,'Sección')||'” · '||coalesce(v_board_title,'Proyecto')||'.',
      new.author_id,v_team_id,v_board_id,new.section_id,jsonb_build_object('author_name',v_author_name,'board_title',coalesce(v_board_title,''),'section_title',coalesce(v_section_title,''),'comment_id',new.id));
  end loop;
  return new;
end;$$;
revoke all on function private.notify_new_comment() from public,anon,authenticated;
drop trigger if exists notify_new_comment_trigger on public.comments;
create trigger notify_new_comment_trigger after insert on public.comments for each row execute function private.notify_new_comment();

create or replace function private.notify_system_announcement()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if new.is_active then
    insert into public.notifications(user_id,type,title,body,metadata)
    select p.id,'system',new.title,new.body,jsonb_build_object('announcement_id',new.id) from public.profiles p;
  end if;
  return new;
end;$$;
revoke all on function private.notify_system_announcement() from public,anon,authenticated;
drop trigger if exists notify_system_announcement_trigger on public.system_announcements;
create trigger notify_system_announcement_trigger after insert on public.system_announcements for each row execute function private.notify_system_announcement();

insert into public.system_announcements(title,body)
select 'Nuevo centro de notificaciones','SOLARE ahora te avisa sobre invitaciones a Teams, comentarios y novedades del sistema.'
where not exists(select 1 from public.system_announcements where title='Nuevo centro de notificaciones');
