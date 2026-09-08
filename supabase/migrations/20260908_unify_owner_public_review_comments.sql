create or replace function public.get_project_comment_threads(p_section_id uuid)
returns table(comment_id uuid,parent_id uuid,author_id uuid,author_name text,avatar_url text,body text,created_at timestamptz,resolved_at timestamptz,resolved_by uuid,mention_user_ids uuid[],channel text)
language plpgsql stable security definer set search_path to '' as $$
declare bid uuid := private.comment_board_id(p_section_id);
begin
  if (select auth.uid()) is null or bid is null or not private.can_view_board(bid) then raise exception 'board_access_required' using errcode='42501'; end if;
  return query
  select c.id,c.parent_id,c.author_id,c.author_name,pr.avatar_url,c.body,c.created_at,c.resolved_at,c.resolved_by,
    coalesce(array_agg(cm.user_id) filter(where cm.user_id is not null),'{}'::uuid[]),c.channel
  from public.comments c
  left join public.profiles pr on pr.id=c.author_id
  left join public.comment_mentions cm on cm.comment_id=c.id
  where c.section_id=p_section_id and c.channel in ('internal','public')
  group by c.id,pr.avatar_url order by c.created_at asc;
end; $$;
revoke all on function public.get_project_comment_threads(uuid) from public, anon;
grant execute on function public.get_project_comment_threads(uuid) to authenticated;

create or replace function public.submit_public_review_reply(p_section_id uuid,p_body text,p_parent_id uuid)
returns uuid language plpgsql security definer set search_path to '' as $$
declare uid uuid := (select auth.uid()); bid uuid := private.comment_board_id(p_section_id); cid uuid; uname text;
begin
  if uid is null or bid is null then raise exception 'board_access_required' using errcode='42501'; end if;
  if not exists(select 1 from public.boards b where b.id=bid and b.owner_id=uid) then raise exception 'only_board_owner' using errcode='42501'; end if;
  if char_length(trim(coalesce(p_body,'')))<1 or char_length(trim(p_body))>2000 then raise exception 'invalid_comment_body' using errcode='22023'; end if;
  if p_parent_id is null or not exists(select 1 from public.comments c where c.id=p_parent_id and c.section_id=p_section_id and c.channel='public') then raise exception 'public_parent_required' using errcode='22023'; end if;
  select coalesce(nullif(pr.full_name,''),split_part(au.email,'@',1),'Propietario') into uname from auth.users au left join public.profiles pr on pr.id=au.id where au.id=uid;
  insert into public.comments(section_id,author_id,author_name,body,channel,parent_id) values(p_section_id,uid,coalesce(uname,'Propietario'),trim(p_body),'public',p_parent_id) returning id into cid;
  return cid;
end; $$;
revoke all on function public.submit_public_review_reply(uuid,text,uuid) from public, anon;
grant execute on function public.submit_public_review_reply(uuid,text,uuid) to authenticated;

create or replace function public.set_project_comment_resolved(p_comment_id uuid,p_resolved boolean)
returns boolean language plpgsql security definer set search_path to '' as $$
declare c public.comments; bid uuid; uid uuid := (select auth.uid());
begin
  select * into c from public.comments where id=p_comment_id and channel in ('internal','public');
  if c.id is null or c.parent_id is not null then raise exception 'root_comment_required' using errcode='22023'; end if;
  bid:=private.comment_board_id(c.section_id);
  if uid is null or bid is null then raise exception 'comment_permission_required' using errcode='42501'; end if;
  if c.channel='public' then
    if not exists(select 1 from public.boards b where b.id=bid and b.owner_id=uid) then raise exception 'only_board_owner' using errcode='42501'; end if;
  elsif not private.can_comment_board(bid) then raise exception 'comment_permission_required' using errcode='42501'; end if;
  update public.comments set resolved_at=case when p_resolved then now() else null end,resolved_by=case when p_resolved then uid else null end where id=p_comment_id;
  return true;
end; $$;
revoke all on function public.set_project_comment_resolved(uuid,boolean) from public, anon;
grant execute on function public.set_project_comment_resolved(uuid,boolean) to authenticated;

create or replace function public.get_board_project_comment_summary(p_board_id uuid)
returns table(section_id uuid,total_count bigint,open_count bigint)
language plpgsql stable security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null or not private.can_view_board(p_board_id) then raise exception 'board_access_required' using errcode='42501'; end if;
  return query
  select c.section_id,count(*) filter(where c.parent_id is null),count(*) filter(where c.parent_id is null and c.resolved_at is null)
  from public.comments c join public.sections s on s.id=c.section_id join public.pages p on p.id=s.page_id
  where p.board_id=p_board_id and c.channel in ('internal','public') group by c.section_id;
end; $$;
revoke all on function public.get_board_project_comment_summary(uuid) from public, anon;
grant execute on function public.get_board_project_comment_summary(uuid) to authenticated;
