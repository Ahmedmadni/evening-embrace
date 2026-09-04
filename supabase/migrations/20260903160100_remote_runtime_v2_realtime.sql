-- R8A hardening: participant-scoped runtime reads are used only for Realtime convergence.
-- Mutations remain RPC-only.

drop policy if exists "remote_night_game_runtime_v2_select_participant"
  on public.remote_night_game_runtime_v2;
create policy "remote_night_game_runtime_v2_select_participant"
  on public.remote_night_game_runtime_v2
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.remote_night_sessions_v2 s
      where s.id=remote_night_game_runtime_v2.session_id
        and auth.uid() in (s.player1_id,s.player2_id)
    )
  );

grant select on table public.remote_night_game_runtime_v2 to authenticated;
revoke insert,update,delete on table public.remote_night_game_runtime_v2 from authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname='supabase_realtime'
      and schemaname='public'
      and tablename='remote_night_game_runtime_v2'
  ) then
    alter publication supabase_realtime add table public.remote_night_game_runtime_v2;
  end if;
end $$;
