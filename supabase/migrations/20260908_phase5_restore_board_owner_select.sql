-- SOLARE IA — Fase 5
-- Permite que el propietario lea directamente la fila de board que acaba de crear.
-- Esto es necesario para INSERT ... RETURNING (incluido crear un proyecto directamente en un Team)
-- sin ampliar el acceso a otros usuarios.

drop policy if exists boards_select_owner_direct on public.boards;
create policy boards_select_owner_direct
on public.boards
for select
to authenticated
using (owner_id = (select auth.uid()));
