alter table public.comments alter column author_id drop not null;

alter table public.comments drop constraint if exists comments_body_length_chk;
alter table public.comments add constraint comments_body_length_chk check (char_length(trim(body)) between 1 and 2000);
alter table public.comments drop constraint if exists comments_author_name_length_chk;
alter table public.comments add constraint comments_author_name_length_chk check (char_length(trim(author_name)) between 1 and 80);

drop policy if exists comments_select_access on public.comments;
create policy comments_select_access on public.comments
for select to authenticated
using (
  exists (
    select 1
    from public.sections s
    join public.pages p on p.id = s.page_id
    where s.id = comments.section_id
      and private.can_view_board(p.board_id)
  )
);

drop policy if exists comments_insert_access on public.comments;
create policy comments_insert_access on public.comments
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(body)) between 1 and 2000
  and exists (
    select 1
    from public.sections s
    join public.pages p on p.id = s.page_id
    where s.id = comments.section_id
      and private.can_comment_board(p.board_id)
  )
);

drop policy if exists comments_delete_author_or_owner on public.comments;
create policy comments_delete_author_or_owner on public.comments
for delete to authenticated
using (
  author_id = (select auth.uid())
  or exists (
    select 1
    from public.sections s
    join public.pages p on p.id = s.page_id
    join public.boards b on b.id = p.board_id
    where s.id = comments.section_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists comments_select_public_share on public.comments;
create policy comments_select_public_share on public.comments
for select to anon
using (
  author_id is null
  and private.public_share_allows_section(section_id)
);

drop policy if exists comments_insert_public_share on public.comments;
create policy comments_insert_public_share on public.comments
for insert to anon
with check (
  author_id is null
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(body)) between 1 and 2000
  and private.public_share_allows_section(section_id)
);

grant select, insert on table public.comments to anon;
grant select, insert, delete on table public.comments to authenticated;

create or replace function public.get_public_guest_comments(p_token text, p_section_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = 'public', 'pg_temp'
as $$
declare
  token_value text := lower(trim(coalesce(p_token,'')));
  result_json jsonb;
begin
  if token_value !~ '^[0-9a-f]{64}$' or p_section_id is null then
    return '[]'::jsonb;
  end if;

  perform set_config('app.solare_share_token', token_value, true);
  if not private.public_share_allows_section(p_section_id) then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id,
    'section_id', q.section_id,
    'author_name', q.author_name,
    'body', q.body,
    'created_at', q.created_at
  ) order by q.created_at), '[]'::jsonb)
  into result_json
  from (
    select c.id, c.section_id, c.author_name, c.body, c.created_at
    from public.comments c
    where c.section_id = p_section_id
      and c.author_id is null
    order by c.created_at desc
    limit 100
  ) q;

  return result_json;
end;
$$;

create or replace function public.submit_guest_comment(p_token text, p_section_id uuid, p_author_name text, p_body text)
returns jsonb
language plpgsql
security invoker
set search_path = 'public', 'pg_temp'
as $$
declare
  token_value text := lower(trim(coalesce(p_token,'')));
  clean_name text := trim(regexp_replace(coalesce(p_author_name,''), '\s+', ' ', 'g'));
  clean_body text := trim(coalesce(p_body,''));
  new_id uuid := gen_random_uuid();
  new_created_at timestamptz := now();
  recent_section_count integer;
  recent_name_count integer;
begin
  if token_value !~ '^[0-9a-f]{64}$' then
    raise exception 'Enlace compartido inválido.';
  end if;
  if p_section_id is null then
    raise exception 'Sección inválida.';
  end if;
  if char_length(clean_name) < 1 or char_length(clean_name) > 80 then
    raise exception 'El nombre debe tener entre 1 y 80 caracteres.';
  end if;
  if char_length(clean_body) < 1 or char_length(clean_body) > 2000 then
    raise exception 'El comentario debe tener entre 1 y 2000 caracteres.';
  end if;

  perform set_config('app.solare_share_token', token_value, true);
  if not private.public_share_allows_section(p_section_id) then
    raise exception 'Este enlace no permite comentar esta sección.';
  end if;

  select count(*) into recent_section_count
  from public.comments c
  where c.section_id = p_section_id
    and c.author_id is null
    and c.created_at > now() - interval '1 minute';

  if recent_section_count >= 12 then
    raise exception 'Hay demasiados comentarios recientes. Inténtalo nuevamente en un minuto.';
  end if;

  select count(*) into recent_name_count
  from public.comments c
  where c.section_id = p_section_id
    and c.author_id is null
    and lower(c.author_name) = lower(clean_name)
    and c.created_at > now() - interval '1 minute';

  if recent_name_count >= 4 then
    raise exception 'Espera un momento antes de enviar otro comentario.';
  end if;

  insert into public.comments(id, section_id, author_id, author_name, body, created_at)
  values(new_id, p_section_id, null, clean_name, clean_body, new_created_at);

  return jsonb_build_object(
    'id', new_id,
    'section_id', p_section_id,
    'author_name', clean_name,
    'body', clean_body,
    'created_at', new_created_at
  );
end;
$$;

revoke execute on function public.get_public_guest_comments(text, uuid) from public, authenticated;
revoke execute on function public.submit_guest_comment(text, uuid, text, text) from public, authenticated;
grant execute on function public.get_public_guest_comments(text, uuid) to anon;
grant execute on function public.submit_guest_comment(text, uuid, text, text) to anon;
