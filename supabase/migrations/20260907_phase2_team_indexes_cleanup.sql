-- SOLARE IA — Fase 2: limpieza de índices
-- Reutiliza idx_boards_owner ya existente y cubre la FK teams.owner_id.

drop index if exists public.boards_owner_id_idx;
create index if not exists teams_owner_id_idx on public.teams(owner_id);
