-- SOLARE IA — Shared view recovery
-- Keep the stable public board snapshot unchanged and expose page-to-page
-- connectors through a separate read-only RPC so connector failures cannot
-- prevent the sitemap from opening.

create or replace function public.get_public_board_snapshot(p_token text)
returns jsonb language plpgsql security invoker set search_path='public','pg_temp' as $$
declare
  token_value text:=lower(trim(coalesce(p_token,''))); shared_board_id uuid; board_json jsonb; pages_json jsonb; sections_json jsonb; tags_json jsonb; connections_json jsonb; notes_json jsonb; mode_value text;
begin
  if token_value !~ '^[0-9a-f]{64}$' then return null; end if;
  perform set_config('app.solare_share_token',token_value,true);
  shared_board_id:=private.public_share_board_id();
  if shared_board_id is null then return null; end if;
  mode_value:=coalesce(private.public_share_mode(),'viewer');
  select jsonb_build_object('id',b.id,'title',b.title,'cam_x',b.cam_x,'cam_y',b.cam_y,'cam_zoom',b.cam_zoom,'theme_primary',b.theme_primary,'theme_secondary',b.theme_secondary,'theme_accent',b.theme_accent,'theme_canvas',b.theme_canvas,'updated_at',b.updated_at) into board_json from public.boards b where b.id=shared_board_id;
  if board_json is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'board_id',p.board_id,'title',p.title,'x',p.x,'y',p.y,'color',p.color,'created_at',p.created_at,'updated_at',p.updated_at) order by p.created_at),'[]'::jsonb) into pages_json from public.pages p where p.board_id=shared_board_id;
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'page_id',s.page_id,'title',s.title,'description_html',s.description_html,'assignee',s.assignee,'color',s.color,'position',s.position,'starred',s.starred,'watching',s.watching) order by s.position,s.created_at),'[]'::jsonb) into sections_json from public.sections s join public.pages p on p.id=s.page_id where p.board_id=shared_board_id;
  select coalesce(jsonb_agg(jsonb_build_object('section_id',st.section_id,'tag',st.tag) order by st.created_at),'[]'::jsonb) into tags_json from public.section_tags st join public.sections s on s.id=st.section_id join public.pages p on p.id=s.page_id where p.board_id=shared_board_id;
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'board_id',c.board_id,'from_section_id',c.from_section_id,'to_section_id',c.to_section_id) order by c.created_at),'[]'::jsonb) into connections_json from public.connections c where c.board_id=shared_board_id;
  select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'board_id',n.board_id,'x',n.x,'y',n.y,'text',n.text) order by n.created_at),'[]'::jsonb) into notes_json from public.notes n where n.board_id=shared_board_id;
  return jsonb_build_object('board',board_json,'pages',pages_json,'sections',sections_json,'tags',tags_json,'connections',connections_json,'notes',notes_json,'share_mode',mode_value);
end;
$$;

revoke all on function public.get_public_board_snapshot(text) from public;
grant execute on function public.get_public_board_snapshot(text) to anon,authenticated;

create or replace function public.get_public_page_connections(p_token text)
returns jsonb
language plpgsql
security definer
set search_path='public','pg_temp'
as $$
declare
  token_value text:=lower(trim(coalesce(p_token,'')));
  shared_board_id uuid;
  result jsonb;
begin
  if token_value !~ '^[0-9a-f]{64}$' then return '[]'::jsonb; end if;
  select bs.board_id into shared_board_id
  from public.board_shares bs
  where bs.is_active=true and bs.token=token_value
  limit 1;
  if shared_board_id is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',pc.id,
    'board_id',pc.board_id,
    'from_page_id',pc.from_page_id,
    'to_page_id',pc.to_page_id,
    'from_side',pc.from_side,
    'to_side',pc.to_side,
    'route',pc.route,
    'arrow_end',pc.arrow_end,
    'updated_at',pc.updated_at
  ) order by pc.created_at),'[]'::jsonb)
  into result
  from public.page_connections pc
  where pc.board_id=shared_board_id;
  return result;
end;
$$;

revoke all on function public.get_public_page_connections(text) from public;
grant execute on function public.get_public_page_connections(text) to anon,authenticated;
revoke select on table public.page_connections from anon;
