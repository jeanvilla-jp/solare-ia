-- SOLARE IA — Phase 7 index cleanup
create index if not exists team_invitations_inviter_id_idx on public.team_invitations(inviter_id);
create index if not exists notifications_actor_id_idx on public.notifications(actor_id) where actor_id is not null;
create index if not exists notifications_team_id_idx on public.notifications(team_id) where team_id is not null;
create index if not exists notifications_board_id_idx on public.notifications(board_id) where board_id is not null;
create index if not exists notifications_section_id_idx on public.notifications(section_id) where section_id is not null;
