-- Phase 11D: Remote Dare round lifecycle.
-- Uses the existing remote session row plus session-scoped mutual preferences.
-- Raw preference answers never cross the RPC boundary.

create or replace function public.start_remote_dare_round(
  p_session_id uuid,
  p_expected_revision bigint,
  p_dare_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  prefs jsonb;
  previous_target text;
  target_slot text;
  previous_used jsonb := '[]'::jsonb;
  next_state jsonb;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_dare_id is null or btrim(p_dare_id) = '' then
    raise exception 'invalid dare';
  end if;

  select * into s
  from public.remote_game_sessions
  where id = p_session_id;

  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  prefs := public.get_remote_preferences_status();
  if coalesce((prefs ->> 'bothSubmitted')::boolean, false) = false then
    raise exception 'remote preferences not ready';
  end if;

  if not (
    coalesce(prefs -> 'mutualIds', '[]'::jsonb) ? 'light_dares'
    or coalesce(prefs -> 'mutualIds', '[]'::jsonb) ? 'bold_dares'
  ) then
    raise exception 'dare category not mutually enabled';
  end if;

  if s.current_game = 'dare'
     and coalesce(s.state ->> 'status', '') in ('revealed', 'accepted') then
    raise exception 'dare round already active';
  end if;

  previous_target := case
    when s.current_game = 'dare' then s.state ->> 'targetSlot'
    else null
  end;

  target_slot := case
    when previous_target = 'player1' then 'player2'
    when previous_target = 'player2' then 'player1'
    else coalesce(s.current_player_slot, 'player1')
  end;

  if s.current_game = 'dare' and s.state ? 'usedDareIds' then
    previous_used := coalesce(s.state -> 'usedDareIds', '[]'::jsonb);
  end if;

  if s.current_game = 'dare' and s.state ? 'dareId' then
    previous_used := previous_used || to_jsonb(array[s.state ->> 'dareId']);
  end if;

  next_state := jsonb_build_object(
    'version', 1,
    'game', 'dare',
    'roundId', gen_random_uuid()::text,
    'status', 'revealed',
    'targetSlot', target_slot,
    'dareId', p_dare_id,
    'usedDareIds', previous_used,
    'redrawUsed', false
  );

  update public.remote_game_sessions
  set
    current_game = 'dare',
    phase = 'revealed',
    current_player_slot = target_slot,
    state = next_state,
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.redraw_remote_dare(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text,
  p_dare_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  next_used jsonb;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'targetSlot') then
    raise exception 'not the target player';
  end if;

  if s.current_game <> 'dare'
     or s.phase <> 'revealed'
     or (s.state ->> 'roundId') <> p_round_id
     or coalesce((s.state ->> 'redrawUsed')::boolean, false) then
    raise exception 'redraw unavailable';
  end if;

  next_used := coalesce(s.state -> 'usedDareIds', '[]'::jsonb)
    || to_jsonb(array[s.state ->> 'dareId']);

  update public.remote_game_sessions
  set
    state = state || jsonb_build_object(
      'dareId', p_dare_id,
      'usedDareIds', next_used,
      'redrawUsed', true
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and phase = 'revealed'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.accept_remote_dare(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'targetSlot') then
    raise exception 'not the target player';
  end if;

  update public.remote_game_sessions
  set
    phase = 'accepted',
    state = state || jsonb_build_object('status', 'accepted'),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'dare'
    and phase = 'revealed'
    and (state ->> 'roundId') = p_round_id
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.cancel_remote_dare_acceptance(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'targetSlot') then
    raise exception 'not the target player';
  end if;

  update public.remote_game_sessions
  set
    phase = 'revealed',
    state = state || jsonb_build_object('status', 'revealed'),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'dare'
    and phase = 'accepted'
    and (state ->> 'roundId') = p_round_id
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.finish_remote_dare(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text,
  p_completed boolean
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  next_status text;
  next_used jsonb;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'targetSlot') then
    raise exception 'not the target player';
  end if;

  if (s.state ->> 'roundId') <> p_round_id then
    raise exception 'wrong round';
  end if;

  if p_completed and s.phase <> 'accepted' then
    raise exception 'dare must be accepted first';
  end if;

  if not p_completed and s.phase not in ('revealed', 'accepted') then
    raise exception 'dare cannot be passed now';
  end if;

  next_status := case when p_completed then 'completed' else 'passed' end;
  next_used := coalesce(s.state -> 'usedDareIds', '[]'::jsonb)
    || to_jsonb(array[s.state ->> 'dareId']);

  update public.remote_game_sessions
  set
    phase = next_status,
    current_player_slot = null,
    state = state || jsonb_build_object(
      'status', next_status,
      'usedDareIds', next_used
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'dare'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

revoke execute on function public.start_remote_dare_round(uuid, bigint, text) from public;
revoke execute on function public.redraw_remote_dare(uuid, bigint, text, text) from public;
revoke execute on function public.accept_remote_dare(uuid, bigint, text) from public;
revoke execute on function public.cancel_remote_dare_acceptance(uuid, bigint, text) from public;
revoke execute on function public.finish_remote_dare(uuid, bigint, text, boolean) from public;

grant execute on function public.start_remote_dare_round(uuid, bigint, text) to authenticated;
grant execute on function public.redraw_remote_dare(uuid, bigint, text, text) to authenticated;
grant execute on function public.accept_remote_dare(uuid, bigint, text) to authenticated;
grant execute on function public.cancel_remote_dare_acceptance(uuid, bigint, text) to authenticated;
grant execute on function public.finish_remote_dare(uuid, bigint, text, boolean) to authenticated;
