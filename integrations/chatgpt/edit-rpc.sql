-- Test in a rolled-back transaction on synthetic records; do not create a second project.
-- Transactional editing under the authenticated caller's existing RLS.
-- No new privileged roles, no service_role, no public write permissions.
create or replace function public.solare_apply_chatgpt_edits(p_board_id uuid,p_operations jsonb)
returns jsonb
language plpgsql security invoker set search_path=''
as $$
declare
  op jsonb; action text; item_id uuid; parent_id uuid; target_id uuid;
  affected uuid; backup uuid; changes jsonb:='[]'::jsonb;
  current_html text; next_text text; next_html text;
  px float8; py float8; pos integer; v_title text; role_name text;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode='42501'; end if;
  role_name:=public.get_my_board_role(p_board_id);
  if role_name is null or role_name not in ('owner','editor') then raise exception 'edit_permission_required' using errcode='42501'; end if;
  if jsonb_typeof(p_operations) is distinct from 'array' then raise exception 'invalid_operations' using errcode='22023'; end if;
  if jsonb_array_length(p_operations) not between 1 and 30 or octet_length(p_operations::text)>500000 then
    raise exception 'invalid_operations' using errcode='22023';
  end if;
  -- Lock existing rows in this board; exact old values are still required on updates.
  perform 1 from public.boards where id=p_board_id and deleted_at is null for update;
  if not found then raise exception 'board_not_found' using errcode='42501'; end if;
  perform 1 from public.pages where board_id=p_board_id order by id for update;
  perform 1 from public.sections s join public.pages p on p.id=s.page_id where p.board_id=p_board_id order by s.id for update of s;
  backup:=public.create_board_version(p_board_id,'Antes de cambios ChatGPT');
  if backup is null then raise exception 'backup_failed'; end if;
  for op in select value from jsonb_array_elements(p_operations) loop
    if jsonb_typeof(op) is distinct from 'object' then raise exception 'invalid_operation'; end if;
    action:=op->>'action'; affected:=null;
    item_id:=(op->>'id')::uuid;
    if action in ('rename_page','rename_section','add_page','add_section') then
      v_title:=trim(coalesce(op->>'title',''));
      if length(v_title) not between 1 and 250 then raise exception 'invalid_title'; end if;
    end if;
    if action='rename_page' then
      update public.pages set title=v_title where id=item_id and board_id=p_board_id and title=op->>'expected_title' returning id into affected;
    elsif action='rename_section' then
      update public.sections s set title=v_title from public.pages p where s.id=item_id and s.page_id=p.id and p.board_id=p_board_id and s.title=op->>'expected_title' returning s.id into affected;
    elsif action in ('replace_section_text','append_section_text') then
      select s.description_html into current_html from public.sections s join public.pages p on p.id=s.page_id where s.id=item_id and p.board_id=p_board_id;
      if not found or current_html is distinct from op->>'expected_html' then raise exception 'stale_or_missing_section'; end if;
      next_text:=coalesce(op->>'text','');
      if length(trim(next_text)) not between 1 and 20000 then raise exception 'invalid_text'; end if;
      next_html:=replace(replace(replace(replace(replace(next_text,'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),chr(39),'&#39;');
      next_html:='<p>'||replace(replace(next_html,chr(13),''),chr(10),'<br>')||'</p>';
      if action='append_section_text' then next_html:=current_html||next_html;
      elsif regexp_replace(current_html,'</?(p|div|br|strong|b|em|i|u|ul|ol|li|span|h[1-6])\s*/?>','','gi') ~ '[<>]' then
        raise exception 'references_present_use_append';
      end if;
      update public.sections set description_html=next_html where id=item_id and description_html=current_html returning id into affected;
    elsif action='move_page' then
      px:=(op->>'x')::float8; py:=(op->>'y')::float8;
      if px is null or py is null or abs(px)>100000 or abs(py)>100000 or px='NaN'::float8 or py='NaN'::float8 then raise exception 'invalid_coordinates'; end if;
      update public.pages set x=px,y=py where id=item_id and board_id=p_board_id and x=(op->>'expected_x')::float8 and y=(op->>'expected_y')::float8 returning id into affected;
    elsif action='add_page' then
      px:=(op->>'x')::float8; py:=(op->>'y')::float8;
      if item_id is null or px is null or py is null or abs(px)>100000 or abs(py)>100000 or px='NaN'::float8 or py='NaN'::float8 then raise exception 'invalid_coordinates_or_id'; end if;
      insert into public.pages(id,board_id,title,x,y,color) values(item_id,p_board_id,v_title,px,py,'#0067ff') returning id into affected;
    elsif action='add_section' then
      parent_id:=(op->>'page_id')::uuid; pos:=(op->>'position')::integer;
      if item_id is null or pos is null or pos not between 0 and 10000 or not exists(select 1 from public.pages where id=parent_id and board_id=p_board_id) then raise exception 'invalid_parent_or_position'; end if;
      next_text:=coalesce(op->>'text','');
      if length(next_text)>20000 then raise exception 'invalid_text'; end if;
      next_html:=replace(replace(replace(replace(replace(next_text,'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;'),chr(39),'&#39;');
      next_html:=case when next_text='' then '' else '<p>'||replace(replace(next_html,chr(13),''),chr(10),'<br>')||'</p>' end;
      insert into public.sections(id,page_id,title,description_html,position) values(item_id,parent_id,v_title,next_html,pos) returning id into affected;
    elsif action='connect_pages' then
      parent_id:=(op->>'from_page_id')::uuid; target_id:=(op->>'to_page_id')::uuid;
      if item_id is null or parent_id is null or target_id is null or parent_id=target_id or (select count(*) from public.pages where board_id=p_board_id and id in(parent_id,target_id))<>2 then raise exception 'invalid_connection'; end if;
      if exists(select 1 from public.page_connections where board_id=p_board_id and from_page_id=parent_id and to_page_id=target_id) then raise exception 'connection_exists'; end if;
      insert into public.page_connections(id,board_id,from_page_id,to_page_id,from_side,to_side,route,arrow_end) values(item_id,p_board_id,parent_id,target_id,'bottom','top','{}'::jsonb,true) returning id into affected;
    else
      raise exception 'unsupported_action';
    end if;
    if affected is null then raise exception 'conflict_or_missing_element'; end if;
    changes:=changes||jsonb_build_array(jsonb_build_object('action',action,'id',affected));
  end loop;
  return jsonb_build_object('board_id',p_board_id,'backup_version',backup,'applied',jsonb_array_length(changes),'changes',changes);
end;
$$;
revoke all on function public.solare_apply_chatgpt_edits(uuid,jsonb) from public,anon;
grant execute on function public.solare_apply_chatgpt_edits(uuid,jsonb) to authenticated;
