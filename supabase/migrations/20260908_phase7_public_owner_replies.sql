-- SOLARE IA — Phase 7 enhancement: public owner replies without exposing internal comments

alter table public.comments add column if not exists channel text not null default 'internal';

do $$ begin
  alter table public.comments add constraint comments_channel_chk check (channel in ('internal','public'));
exception when duplicate_object then null; end $$;

update public.comments set channel='public' where author_id is null and channel<>'public';

drop policy if exists comments_insert_access on public.comments;
create policy comments_insert_access on public.comments for insert to authenticated
with check (
  author_id=(select auth.uid())
  and channel='internal'
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(body)) between 1 and 2000
  and exists(
    select 1 from public.sections s join public.pages p on p.id=s.page_id
    where s.id=comments.section_id and private.can_comment_board(p.board_id)
  )
);

drop policy if exists comments_insert_public_owner on public.comments;
create policy comments_insert_public_owner on public.comments for insert to authenticated
with check (
  author_id=(select auth.uid())
  and channel='public'
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(body)) between 1 and 2000
  and private.public_share_allows_section(section_id)
  and exists(
    select 1
    from public.sections s
    join public.pages p on p.id=s.page_id
    join public.boards b on b.id=p.board_id
    where s.id=comments.section_id and b.owner_id=(select auth.uid())
  )
);

drop policy if exists comments_select_public_share on public.comments;
create policy comments_select_public_share on public.comments for select to anon
using (channel='public' and private.public_share_allows_section(section_id));

drop policy if exists comments_insert_public_share on public.comments;
create policy comments_insert_public_share on public.comments for insert to anon
with check (
  author_id is null
  and channel='public'
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(body)) between 1 and 2000
  and private.public_share_allows_section(section_id)
);

create or replace function public.get_public_guest_comments(p_token text,p_section_id uuid)
returns jsonb language plpgsql security invoker set search_path='public','pg_temp'
as $$
declare token_value text:=lower(trim(coalesce(p_token,''))); result_json jsonb;
begin
  if token_value !~ '^[0-9a-f]{64}$' or p_section_id is null then return '[]'::jsonb; end if;
  perform set_config('app.solare_share_token',token_value,true);
  if not private.public_share_allows_section(p_section_id) then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',q.id,'section_id',q.section_id,'author_name',q.author_name,'author_role',case when q.author_id is null then 'guest' else 'owner' end,
    'body',q.body,'created_at',q.created_at
  ) order by q.created_at),'[]'::jsonb)
  into result_json
  from (
    select c.id,c.section_id,c.author_id,c.author_name,c.body,c.created_at
    from public.comments c
    where c.section_id=p_section_id and c.channel='public'
    order by c.created_at desc limit 100
  ) q;
  return result_json;
end;$$;

create or replace function public.submit_guest_comment(p_token text,p_section_id uuid,p_author_name text,p_body text)
returns jsonb language plpgsql security invoker set search_path='public','pg_temp'
as $$
declare
  token_value text:=lower(trim(coalesce(p_token,'')));
  clean_name text:=trim(regexp_replace(coalesce(p_author_name,''),'\s+',' ','g'));
  clean_body text:=trim(coalesce(p_body,''));
  new_id uuid:=gen_random_uuid(); new_created_at timestamptz:=now(); recent_section_count integer; recent_name_count integer;
begin
  if token_value !~ '^[0-9a-f]{64}$' then raise exception 'Enlace compartido inválido.'; end if;
  if p_section_id is null then raise exception 'Sección inválida.'; end if;
  if char_length(clean_name)<1 or char_length(clean_name)>80 then raise exception 'El nombre debe tener entre 1 y 80 caracteres.'; end if;
  if char_length(clean_body)<1 or char_length(clean_body)>2000 then raise exception 'El comentario debe tener entre 1 y 2000 caracteres.'; end if;
  perform set_config('app.solare_share_token',token_value,true);
  if not private.public_share_allows_section(p_section_id) then raise exception 'Este enlace no permite comentar esta sección.'; end if;
  select count(*) into recent_section_count from public.comments c where c.section_id=p_section_id and c.channel='public' and c.author_id is null and c.created_at>now()-interval '1 minute';
  if recent_section_count>=12 then raise exception 'Hay demasiados comentarios recientes. Inténtalo nuevamente en un minuto.'; end if;
  select count(*) into recent_name_count from public.comments c where c.section_id=p_section_id and c.channel='public' and c.author_id is null and lower(c.author_name)=lower(clean_name) and c.created_at>now()-interval '1 minute';
  if recent_name_count>=4 then raise exception 'Espera un momento antes de enviar otro comentario.'; end if;
  insert into public.comments(id,section_id,author_id,author_name,body,created_at,channel)
  values(new_id,p_section_id,null,clean_name,clean_body,new_created_at,'public');
  return jsonb_build_object('id',new_id,'section_id',p_section_id,'author_name',clean_name,'author_role','guest','body',clean_body,'created_at',new_created_at);
end;$$;

create or replace function public.get_public_share_role(p_token text)
returns text language plpgsql security invoker set search_path='public','pg_temp'
as $$
declare token_value text:=lower(trim(coalesce(p_token,''))); shared_board uuid;
begin
  if auth.uid() is null or token_value !~ '^[0-9a-f]{64}$' then return null; end if;
  perform set_config('app.solare_share_token',token_value,true);
  shared_board:=private.public_share_board_id();
  if shared_board is null then return null; end if;
  if exists(select 1 from public.boards b where b.id=shared_board and b.owner_id=(select auth.uid())) then return 'owner'; end if;
  return null;
end;$$;
revoke all on function public.get_public_share_role(text) from public,anon;
grant execute on function public.get_public_share_role(text) to authenticated;

create or replace function public.submit_public_owner_comment(p_token text,p_section_id uuid,p_body text)
returns jsonb language plpgsql security invoker set search_path='public','pg_temp'
as $$
declare
  token_value text:=lower(trim(coalesce(p_token,''))); clean_body text:=trim(coalesce(p_body,'')); uid uuid:=auth.uid(); clean_name text;
  new_id uuid:=gen_random_uuid(); new_created_at timestamptz:=now();
begin
  if uid is null then raise exception 'Debes iniciar sesión como propietario.' using errcode='42501'; end if;
  if token_value !~ '^[0-9a-f]{64}$' then raise exception 'Enlace compartido inválido.'; end if;
  if p_section_id is null then raise exception 'Sección inválida.'; end if;
  if char_length(clean_body)<1 or char_length(clean_body)>2000 then raise exception 'El comentario debe tener entre 1 y 2000 caracteres.'; end if;
  perform set_config('app.solare_share_token',token_value,true);
  if not private.public_share_allows_section(p_section_id) then raise exception 'Este enlace no permite comentar esta sección.'; end if;
  if not exists(
    select 1 from public.sections s join public.pages p on p.id=s.page_id join public.boards b on b.id=p.board_id
    where s.id=p_section_id and b.owner_id=uid
  ) then raise exception 'Solo el propietario del proyecto puede responder públicamente.' using errcode='42501'; end if;
  select coalesce(nullif(trim(p.full_name),''),'Propietario') into clean_name from public.profiles p where p.id=uid;
  clean_name:=coalesce(clean_name,'Propietario');
  insert into public.comments(id,section_id,author_id,author_name,body,created_at,channel)
  values(new_id,p_section_id,uid,clean_name,clean_body,new_created_at,'public');
  return jsonb_build_object('id',new_id,'section_id',p_section_id,'author_name',clean_name,'author_role','owner','body',clean_body,'created_at',new_created_at);
end;$$;
revoke all on function public.submit_public_owner_comment(text,uuid,text) from public,anon;
grant execute on function public.submit_public_owner_comment(text,uuid,text) to authenticated;

notify pgrst,'reload schema';
