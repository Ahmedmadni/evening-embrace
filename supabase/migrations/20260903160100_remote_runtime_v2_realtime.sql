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

-- The existing /friends shell renders phases game_lobby/game_selected. Keep an
-- active Remote V2 runtime inside that shell while current_game disambiguates
-- it from the actual selection lobby. R8B can reuse the same shell contract.
create or replace function public.enter_remote_runtime_shell_v2(
  p_session_id uuid,
  p_expected_session_revision bigint
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  update public.remote_night_sessions_v2 s
  set phase='game_selected',revision=s.revision+1
  where s.id=p_session_id
    and s.revision=p_expected_session_revision
    and s.current_game is not null
    and s.status='active'
    and auth.uid() in (s.player1_id,s.player2_id);

  if not found then raise exception 'stale session revision or runtime unavailable'; end if;
  return true;
end;
$$;

revoke execute on function public.enter_remote_runtime_shell_v2(uuid,bigint) from public;
grant execute on function public.enter_remote_runtime_shell_v2(uuid,bigint) to authenticated;
