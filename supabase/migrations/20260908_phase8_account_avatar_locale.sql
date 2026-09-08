-- SOLARE IA — Phase 8: avatar storage and persistent locale

alter table public.profiles add column if not exists locale text not null default 'es';

do $$ begin
  alter table public.profiles add constraint profiles_locale_chk check (locale in ('es','en'));
exception when duplicate_object then null; end $$;

drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self on public.profiles for select to authenticated
using (id=(select auth.uid()));

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
using (id=(select auth.uid())) with check (id=(select auth.uid()));

revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('avatars','avatars',true,3145728,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set
  public=excluded.public,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists solare_avatar_insert_own on storage.objects;
create policy solare_avatar_insert_own on storage.objects for insert to authenticated
with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists solare_avatar_select_own on storage.objects;
create policy solare_avatar_select_own on storage.objects for select to authenticated
using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists solare_avatar_update_own on storage.objects;
create policy solare_avatar_update_own on storage.objects for update to authenticated
using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists solare_avatar_delete_own on storage.objects;
create policy solare_avatar_delete_own on storage.objects for delete to authenticated
using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);

notify pgrst,'reload schema';
