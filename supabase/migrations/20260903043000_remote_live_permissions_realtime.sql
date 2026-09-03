-- Phase 11B: reconcile repository migrations with the live Remote Play setup.
--
-- The Remote Session + Remote Know Me SQL was applied manually in the live
-- Lovable Cloud database while credits were unavailable. This follow-up keeps
-- the repository as the source of truth for the two live-only hardening steps:
-- authenticated table reads (still governed by RLS) and Realtime publication.

-- Authenticated clients read these rows directly. RLS remains enabled and is
-- still the authorization boundary; no INSERT/UPDATE/DELETE table grants are
-- added because writes go through SECURITY DEFINER RPCs.
grant select on table public.remote_game_sessions to authenticated;
grant select on table public.remote_private_game_data to authenticated;

-- Anonymous users must not be able to read Remote Play state.
revoke all on table public.remote_game_sessions from anon;
revoke all on table public.remote_private_game_data from anon;

-- Keep remote session changes synchronized between the two devices. Make the
-- publication update idempotent so this migration is safe whether the live
-- table was already added manually or is being provisioned from scratch.
do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'remote_game_sessions'
  ) then
    alter publication supabase_realtime add table public.remote_game_sessions;
  end if;
end
$$;
