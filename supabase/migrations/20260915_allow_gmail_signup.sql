-- SOLARE IA — signup domains
-- Allow controlled registration with Webtilia or Gmail accounts.
-- The trigger name is kept for backward compatibility with the current schema.

create or replace function private.enforce_webtilia_email_signup()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.email is null
     or lower(new.email) !~ '^[^@]+@(webtilia[.]com|gmail[.]com)$' then
    raise exception 'SOLARE_ALLOWED_EMAIL_ONLY'
      using errcode = 'P0001',
            hint = 'Only @webtilia.com and @gmail.com accounts can be created in SOLARE IA.';
  end if;
  return new;
end;
$$;