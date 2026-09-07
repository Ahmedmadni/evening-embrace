-- Release closeout: purge transient game-private state when a remote game ends.
-- Ended games are not resumable, so their runtime is reduced to a consent-safe tombstone.

create or replace function public.end_remote_game_v2(
  p_session_id uuid,
  p_expected_session_revision bigint
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision <> p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is null then return true; end if;

  -- Every row below is transient gameplay material. None is account history,
  -- a saved preference, or a completed aggregate outcome.
  delete from public.remote_night_game_secret_choices_v2 where session_id=s.id;
  delete from public.remote_intimacy_sync_pools_v2 where session_id=s.id;
  delete from public.remote_secret_auction_pools_v2 where session_id=s.id;
  delete from public.remote_the_deal_hands_v2 where session_id=s.id;
  delete from public.remote_chain_reaction_pool_v2 where session_id=s.id;
  delete from public.remote_midnight_memory_board_v2 where session_id=s.id;
  delete from public.remote_double_or_nothing_rewards_v2 where session_id=s.id;
  delete from public.remote_vault_secrets_v2 where session_id=s.id;
  delete from public.remote_midnight_heist_secrets_v2 where session_id=s.id;

  update public.remote_night_game_runtime_v2
  set
    status='completed',
    current_turn=null,
    state=jsonb_build_object(
      'version',1,
      'game',game_id,
      'phase','ended',
      'endedByParticipant',true,
      'executionConsent',false,
      'passPenalty',0,
      'individualChoicesExposed',false
    ),
    completed_at=coalesce(completed_at,now()),
    revision=revision+1
  where session_id=s.id;

  update public.remote_night_game_lobby_v2
  set
    proposed_game=null,
    proposed_by=null,
    proposal_version=proposal_version+1,
    player1_confirmed=false,
    player2_confirmed=false,
    locked_game=null
  where session_id=s.id;

  update public.remote_night_sessions_v2
  set
    current_game=null,
    phase='game_lobby',
    revision=revision+1,
    state=jsonb_set(
      coalesce(state,'{}'::jsonb),
      '{gameLobby}',
      jsonb_build_object(
        'proposedGame',null,
        'proposedBySlot',null,
        'proposalVersion',coalesce(
          (
            select proposal_version
            from public.remote_night_game_lobby_v2
            where session_id=s.id
          ),
          0
        ),
        'player1Confirmed',false,
        'player2Confirmed',false,
        'bothConfirmed',false,
        'lockedGame',null
      ),
      true
    )
  where id=s.id;

  return true;
end;
$$;

revoke execute on function public.end_remote_game_v2(uuid,bigint) from public;
grant execute on function public.end_remote_game_v2(uuid,bigint) to authenticated;

-- Remove transient rows left by games that ended before this hardening shipped.
update public.remote_night_game_runtime_v2 r
set
  status='completed',
  current_turn=null,
  state=jsonb_build_object(
    'version',1,
    'game',r.game_id,
    'phase','ended',
    'endedByParticipant',true,
    'executionConsent',false,
    'passPenalty',0,
    'individualChoicesExposed',false
  ),
  completed_at=coalesce(r.completed_at,now()),
  revision=r.revision+1
from public.remote_night_sessions_v2 s
where r.session_id=s.id
  and s.current_game is null
  and coalesce(r.state->>'phase','')<>'ended';

delete from public.remote_night_game_secret_choices_v2 c
using public.remote_night_sessions_v2 s
where c.session_id=s.id and s.current_game is null;

delete from public.remote_intimacy_sync_pools_v2 p
using public.remote_night_sessions_v2 s
where p.session_id=s.id and s.current_game is null;

delete from public.remote_secret_auction_pools_v2 p
using public.remote_night_sessions_v2 s
where p.session_id=s.id and s.current_game is null;

delete from public.remote_the_deal_hands_v2 h
using public.remote_night_sessions_v2 s
where h.session_id=s.id and s.current_game is null;

delete from public.remote_chain_reaction_pool_v2 p
using public.remote_night_sessions_v2 s
where p.session_id=s.id and s.current_game is null;

delete from public.remote_midnight_memory_board_v2 b
using public.remote_night_sessions_v2 s
where b.session_id=s.id and s.current_game is null;

delete from public.remote_double_or_nothing_rewards_v2 r
using public.remote_night_sessions_v2 s
where r.session_id=s.id and s.current_game is null;

delete from public.remote_vault_secrets_v2 v
using public.remote_night_sessions_v2 s
where v.session_id=s.id and s.current_game is null;

delete from public.remote_midnight_heist_secrets_v2 h
using public.remote_night_sessions_v2 s
where h.session_id=s.id and s.current_game is null;
