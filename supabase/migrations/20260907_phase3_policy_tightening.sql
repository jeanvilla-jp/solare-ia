-- SOLARE IA — Fase 3 hardening
-- El acceso anónimo ejecuta únicamente las policies de compartir público.

create index if not exists board_shares_created_by_idx
  on public.board_shares(created_by);

drop policy if exists pages_select_access on public.pages;
create policy pages_select_access on public.pages for select to authenticated
using(private.can_view_board(board_id));

drop policy if exists sections_select_access on public.sections;
create policy sections_select_access on public.sections for select to authenticated
using(exists(
  select 1 from public.pages p
  where p.id=sections.page_id and private.can_view_board(p.board_id)
));

drop policy if exists section_tags_select_access on public.section_tags;
create policy section_tags_select_access on public.section_tags for select to authenticated
using(exists(
  select 1 from public.sections s
  join public.pages p on p.id=s.page_id
  where s.id=section_tags.section_id and private.can_view_board(p.board_id)
));
