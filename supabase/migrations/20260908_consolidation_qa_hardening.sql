create index if not exists board_versions_created_by_idx on public.board_versions(created_by);
create index if not exists comments_resolved_by_idx on public.comments(resolved_by);
create index if not exists connections_from_section_id_idx on public.connections(from_section_id);
create index if not exists connections_to_section_id_idx on public.connections(to_section_id);
create index if not exists notes_board_id_idx on public.notes(board_id);

drop policy if exists boards_select_access on public.boards;
drop policy if exists boards_select_owner_direct on public.boards;
create policy boards_select_access
on public.boards
for select
to authenticated
using (
  ((owner_id = (select auth.uid())) and deleted_at is null)
  or private.can_view_board(id)
);

drop policy if exists comments_insert_access on public.comments;
drop policy if exists comments_insert_public_owner on public.comments;
create policy comments_insert_access
on public.comments
for insert
to authenticated
with check (
  author_id = (select auth.uid())
  and char_length(trim(author_name)) between 1 and 80
  and char_length(trim(body)) between 1 and 2000
  and (
    (
      channel = 'internal'
      and exists (
        select 1
        from public.sections s
        join public.pages p on p.id = s.page_id
        where s.id = comments.section_id
          and private.can_comment_board(p.board_id)
      )
    )
    or
    (
      channel = 'public'
      and private.public_share_allows_section(section_id)
      and exists (
        select 1
        from public.sections s
        join public.pages p on p.id = s.page_id
        join public.boards b on b.id = p.board_id
        where s.id = comments.section_id
          and b.owner_id = (select auth.uid())
      )
    )
  )
);

drop policy if exists system_announcements_no_direct_access on public.system_announcements;
create policy system_announcements_no_direct_access
on public.system_announcements
for select
to anon, authenticated
using (false);
revoke all on table public.system_announcements from anon, authenticated;

revoke execute on function public.create_board_version(uuid,text) from public, anon;
grant execute on function public.create_board_version(uuid,text) to authenticated;
revoke execute on function public.delete_board_forever(uuid) from public, anon;
grant execute on function public.delete_board_forever(uuid) to authenticated;
revoke execute on function public.duplicate_board(uuid) from public, anon;
grant execute on function public.duplicate_board(uuid) to authenticated;
revoke execute on function public.get_board_comment_summary(uuid) from public, anon;
grant execute on function public.get_board_comment_summary(uuid) to authenticated;
revoke execute on function public.get_internal_comment_threads(uuid) from public, anon;
grant execute on function public.get_internal_comment_threads(uuid) to authenticated;
revoke execute on function public.list_board_versions(uuid) from public, anon;
grant execute on function public.list_board_versions(uuid) to authenticated;
revoke execute on function public.list_trash() from public, anon;
grant execute on function public.list_trash() to authenticated;
revoke execute on function public.restore_board_version(uuid) from public, anon;
grant execute on function public.restore_board_version(uuid) to authenticated;
revoke execute on function public.restore_trashed_board(uuid) from public, anon;
grant execute on function public.restore_trashed_board(uuid) to authenticated;
revoke execute on function public.set_internal_comment_resolved(uuid,boolean) from public, anon;
grant execute on function public.set_internal_comment_resolved(uuid,boolean) to authenticated;
revoke execute on function public.submit_internal_thread_comment(uuid,text,uuid,uuid[]) from public, anon;
grant execute on function public.submit_internal_thread_comment(uuid,text,uuid,uuid[]) to authenticated;
revoke execute on function public.trash_board(uuid) from public, anon;
grant execute on function public.trash_board(uuid) to authenticated;
