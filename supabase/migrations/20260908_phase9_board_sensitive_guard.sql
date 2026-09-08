-- SOLARE IA Phase 9 — sensitive board fields stay owner-only.
create or replace function private.guard_board_sensitive_update()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
begin
  if old.owner_id<>(select auth.uid()) then
    if new.owner_id is distinct from old.owner_id
       or new.visibility is distinct from old.visibility
       or new.team_id is distinct from old.team_id then
      raise exception 'only_board_owner_can_change_scope' using errcode='42501';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_board_sensitive_update on public.boards;
create trigger guard_board_sensitive_update before update on public.boards for each row execute function private.guard_board_sensitive_update();
notify pgrst,'reload schema';