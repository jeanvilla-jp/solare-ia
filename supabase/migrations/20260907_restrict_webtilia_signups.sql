-- Phase 1 MVP: only new @webtilia.com accounts may be created.
-- Existing users are intentionally unaffected so the current testing/review account keeps working.
create or replace function private.enforce_webtilia_email_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is null or lower(new.email) !~ '^[^@]+@webtilia\.com$' then
    raise exception 'SOLARE_WEBTILIA_EMAIL_ONLY'
      using errcode = 'P0001',
            hint = 'Only @webtilia.com accounts can be created in SOLARE IA.';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_webtilia_email_signup on auth.users;
create trigger enforce_webtilia_email_signup
before insert on auth.users
for each row
execute function private.enforce_webtilia_email_signup();