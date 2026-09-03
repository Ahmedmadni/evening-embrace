-- Phase 11F: Remote Position Night.
-- Keeps face-down offers + selected/executed position ids in the shared remote
-- session, while the actual user-owned images remain static app assets.
--
-- No raw sexual content is stored in the database: only numeric asset ids,
-- timing, and couple-level feedback are persisted.

create table if not exists public.remote_position_deck_state (
  couple_id uuid primary key references public.couples (id) on delete cascade,
  cycle integer not null default 1 check (cycle >= 1),
  selected_ids integer[] not null default '{}'::integer[],
  last_selected_id integer,
  updated_at timestamptz not null default now()
);

alter table public.remote_position_deck_state enable row level security;

-- The cycle bag is internal implementation state. Clients receive candidates
-- only through the SECURITY DEFINER RPC surface below.
revoke all on table public.remote_position_deck_state from anon;
revoke all on table public.remote_position_deck_state from authenticated;

create table if not exists public.remote_position_history (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  session_id uuid not null references public.remote_game_sessions (id) on delete cascade,
  night_id text not null,
  execution_index integer not null check (execution_index >= 0),
  position_id integer not null check (position_id > 0),
  duration_ms bigint not null default 0 check (duration_ms >= 0),
  rating text not null check (rating in ('love', 'good', 'okay', 'skip')),
  favorite boolean not null default false,
  repeat boolean not null default false,
  recorded_by uuid not null references auth.users (id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (session_id, night_id, execution_index)
);

alter table public.remote_position_history enable row level security;

drop policy if exists "remote_position_history_select_member"
  on public.remote_position_history;
create policy "remote_position_history_select_member"
  on public.remote_position_history
  for select
  to authenticated
  using (public.is_couple_member(couple_id));

grant select on table public.remote_position_history to authenticated;
revoke all on table public.remote_position_history from anon;

-- ----------------------------------------------------------- internal helper

create or replace function public.remote_position_candidate_ids(
  p_couple_id uuid,
  p_active_ids integer[],
  p_offered_ids integer[],
  p_selected_night integer[],
  p_hand_size integer default 6
)
returns integer[]
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_active integer[];
  deck public.remote_position_deck_state;
  candidates integer[] := '{}'::integer[];
  active_count integer;
  fresh_count integer;
  did_reset boolean := false;
begin
  if p_hand_size < 1 or p_hand_size > 12 then
    raise exception 'invalid hand size';
  end if;

  select coalesce(array_agg(id order by id), '{}'::integer[])
    into clean_active
  from (
    select distinct id
    from unnest(coalesce(p_active_ids, '{}'::integer[])) id
    where id > 0
  ) q;

  active_count := cardinality(clean_active);
  if active_count = 0 then
    return '{}'::integer[];
  end if;

  insert into public.remote_position_deck_state (couple_id)
  values (p_couple_id)
  on conflict (couple_id) do nothing;

  select * into deck
  from public.remote_position_deck_state
  where couple_id = p_couple_id
  for update;

  select count(*) into fresh_count
  from unnest(clean_active) id
  where not (id = any(coalesce(deck.selected_ids, '{}'::integer[])));

  -- A selected position stays out until every currently active position has
  -- had a turn. Once exhausted, begin a fresh cycle.
  if fresh_count = 0 then
    update public.remote_position_deck_state
    set cycle = cycle + 1,
        selected_ids = '{}'::integer[],
        updated_at = now()
    where couple_id = p_couple_id
    returning * into deck;
    did_reset := true;
  end if;

  select coalesce(array_agg(id), '{}'::integer[])
    into candidates
  from (
    select id
    from unnest(clean_active) id
    where not (id = any(coalesce(deck.selected_ids, '{}'::integer[])))
      and not (id = any(coalesce(p_offered_ids, '{}'::integer[])))
      and not (id = any(coalesce(p_selected_night, '{}'::integer[])))
      and (
        not did_reset
        or active_count <= 1
        or deck.last_selected_id is null
        or id <> deck.last_selected_id
      )
    order by random()
    limit p_hand_size
  ) q;

  -- If the cross-cycle repeat guard was the only thing preventing a valid
  -- offer, relax only that guard; same-night offered/selected ids still win.
  if cardinality(candidates) = 0 and did_reset then
    select coalesce(array_agg(id), '{}'::integer[])
      into candidates
    from (
      select id
      from unnest(clean_active) id
      where not (id = any(coalesce(deck.selected_ids, '{}'::integer[])))
        and not (id = any(coalesce(p_offered_ids, '{}'::integer[])))
        and not (id = any(coalesce(p_selected_night, '{}'::integer[])))
      order by random()
      limit p_hand_size
    ) q;
  end if;

  return candidates;
end;
$$;

revoke execute on function public.remote_position_candidate_ids(uuid, integer[], integer[], integer[], integer)
from public;

-- --------------------------------------------------------------- start night

create or replace function public.start_remote_position_night(
  p_session_id uuid,
  p_expected_revision bigint,
  p_target_count integer,
  p_layout text,
  p_active_ids integer[]
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  prefs jsonb;
  caller_slot text;
  candidates integer[];
  night_id text := gen_random_uuid()::text;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_target_count not in (3, 5, 7, 10) then
    raise exception 'invalid target count';
  end if;

  if p_layout not in ('fan', 'grid', 'row', 'stack') then
    raise exception 'invalid layout';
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

  if not (coalesce(prefs -> 'mutualIds', '[]'::jsonb) ? 'private_rewards') then
    raise exception 'position cards not mutually enabled';
  end if;

  if s.current_game = 'positions'
     and coalesce(s.state ->> 'status', '') in ('choosing', 'ready', 'executing') then
    raise exception 'position night already active';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null then
    raise exception 'not a couple member';
  end if;

  candidates := public.remote_position_candidate_ids(
    s.couple_id,
    p_active_ids,
    '{}'::integer[],
    '{}'::integer[],
    6
  );

  if cardinality(candidates) = 0 then
    raise exception 'no active position cards';
  end if;

  update public.remote_game_sessions
  set
    current_game = 'positions',
    phase = 'choosing',
    current_player_slot = caller_slot,
    state = jsonb_build_object(
      'version', 1,
      'game', 'positions',
      'nightId', night_id,
      'status', 'choosing',
      'targetCount', p_target_count,
      'turn', caller_slot,
      'layout', p_layout,
      'offeredIds', to_jsonb(candidates),
      'candidateIds', to_jsonb(candidates),
      'selectedIds', '[]'::jsonb,
      'executionIndex', 0,
      'timer', jsonb_build_object('runningSince', null, 'accumulatedMs', 0),
      'executions', '[]'::jsonb
    ),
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

-- ------------------------------------------------------------ choose / offer

create or replace function public.select_remote_position_card(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text,
  p_position_id integer
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  next_slot text;
  selected jsonb;
  selected_count integer;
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
  if caller_slot is null or caller_slot <> (s.state ->> 'turn') then
    raise exception 'not your selection turn';
  end if;

  if s.current_game <> 'positions'
     or s.phase <> 'choosing'
     or (s.state ->> 'nightId') <> p_night_id then
    raise exception 'position night not choosing';
  end if;

  if not coalesce(s.state -> 'candidateIds', '[]'::jsonb) ? p_position_id::text then
    -- jsonb ? checks string keys/elements, but numeric JSON arrays do not match
    -- directly. Use the explicit numeric scan below as the authoritative check.
    if not exists (
      select 1
      from jsonb_array_elements_text(coalesce(s.state -> 'candidateIds', '[]'::jsonb)) value
      where value::integer = p_position_id
    ) then
      raise exception 'position not in current offer';
    end if;
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(coalesce(s.state -> 'selectedIds', '[]'::jsonb)) value
    where value::integer = p_position_id
  ) then
    raise exception 'position already selected tonight';
  end if;

  selected := coalesce(s.state -> 'selectedIds', '[]'::jsonb) || to_jsonb(p_position_id);
  selected_count := jsonb_array_length(selected);
  next_slot := case when caller_slot = 'player1' then 'player2' else 'player1' end;

  insert into public.remote_position_deck_state (couple_id, selected_ids, last_selected_id)
  values (s.couple_id, array[p_position_id], p_position_id)
  on conflict (couple_id)
  do update set
    selected_ids = case
      when p_position_id = any(public.remote_position_deck_state.selected_ids)
        then public.remote_position_deck_state.selected_ids
      else array_append(public.remote_position_deck_state.selected_ids, p_position_id)
    end,
    last_selected_id = p_position_id,
    updated_at = now();

  update public.remote_game_sessions
  set
    phase = case
      when selected_count >= (state ->> 'targetCount')::integer then 'ready'
      else 'choosing'
    end,
    current_player_slot = case
      when selected_count >= (state ->> 'targetCount')::integer then null
      else next_slot
    end,
    state = state || jsonb_build_object(
      'status', case
        when selected_count >= (state ->> 'targetCount')::integer then 'ready'
        else 'choosing'
      end,
      'turn', next_slot,
      'selectedIds', selected,
      'candidateIds', '[]'::jsonb
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'positions'
    and phase = 'choosing'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.deal_remote_position_candidates(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text,
  p_active_ids integer[]
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  candidates integer[];
  offered integer[];
  selected integer[];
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
  if caller_slot is null or caller_slot <> (s.state ->> 'turn') then
    raise exception 'not your selection turn';
  end if;

  if s.current_game <> 'positions'
     or s.phase <> 'choosing'
     or (s.state ->> 'nightId') <> p_night_id
     or jsonb_array_length(coalesce(s.state -> 'candidateIds', '[]'::jsonb)) > 0 then
    raise exception 'cannot deal candidates now';
  end if;

  select coalesce(array_agg(value::integer), '{}'::integer[])
    into offered
  from jsonb_array_elements_text(coalesce(s.state -> 'offeredIds', '[]'::jsonb)) value;

  select coalesce(array_agg(value::integer), '{}'::integer[])
    into selected
  from jsonb_array_elements_text(coalesce(s.state -> 'selectedIds', '[]'::jsonb)) value;

  candidates := public.remote_position_candidate_ids(
    s.couple_id,
    p_active_ids,
    offered,
    selected,
    6
  );

  if cardinality(candidates) = 0 then
    update public.remote_game_sessions
    set
      phase = case when cardinality(selected) > 0 then 'ready' else 'choosing' end,
      current_player_slot = case when cardinality(selected) > 0 then null else current_player_slot end,
      state = state || jsonb_build_object(
        'status', case when cardinality(selected) > 0 then 'ready' else 'choosing' end,
        'candidateIds', '[]'::jsonb
      ),
      revision = revision + 1
    where id = p_session_id
      and status = 'active'
      and revision = p_expected_revision
      and public.is_couple_member(couple_id)
    returning * into result;
  else
    update public.remote_game_sessions
    set
      state = state || jsonb_build_object(
        'candidateIds', to_jsonb(candidates),
        'offeredIds', coalesce(state -> 'offeredIds', '[]'::jsonb) || to_jsonb(candidates)
      ),
      revision = revision + 1
    where id = p_session_id
      and status = 'active'
      and revision = p_expected_revision
      and public.is_couple_member(couple_id)
    returning * into result;
  end if;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

-- --------------------------------------------------------------- execution

create or replace function public.start_remote_position_execution(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  update public.remote_game_sessions
  set
    phase = 'executing',
    current_player_slot = null,
    state = state || jsonb_build_object(
      'status', 'executing',
      'executionIndex', 0,
      'timer', jsonb_build_object('runningSince', null, 'accumulatedMs', 0)
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'positions'
    and phase = 'ready'
    and (state ->> 'nightId') = p_night_id
    and jsonb_array_length(coalesce(state -> 'selectedIds', '[]'::jsonb)) > 0
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.start_remote_position_timer(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  update public.remote_game_sessions
  set
    state = jsonb_set(
      state,
      '{timer}',
      coalesce(state -> 'timer', '{}'::jsonb) || jsonb_build_object('runningSince', clock_timestamp())
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'positions'
    and phase = 'executing'
    and (state ->> 'nightId') = p_night_id
    and (state -> 'timer' ->> 'runningSince') is null
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.pause_remote_position_timer(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  accumulated bigint;
  elapsed bigint;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  if s.current_game <> 'positions'
     or s.phase <> 'executing'
     or (s.state ->> 'nightId') <> p_night_id
     or (s.state -> 'timer' ->> 'runningSince') is null then
    raise exception 'timer not running';
  end if;

  accumulated := coalesce((s.state -> 'timer' ->> 'accumulatedMs')::bigint, 0);
  elapsed := greatest(
    0,
    floor(extract(epoch from (clock_timestamp() - (s.state -> 'timer' ->> 'runningSince')::timestamptz)) * 1000)::bigint
  );

  update public.remote_game_sessions
  set
    state = jsonb_set(
      state,
      '{timer}',
      jsonb_build_object('runningSince', null, 'accumulatedMs', accumulated + elapsed)
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'positions'
    and phase = 'executing'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.finish_remote_position(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text,
  p_rating text,
  p_favorite boolean default false,
  p_repeat boolean default false
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  execution_index integer;
  position_id integer;
  accumulated bigint;
  elapsed bigint := 0;
  duration_ms bigint;
  next_index integer;
  done boolean;
  next_execution jsonb;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_rating not in ('love', 'good', 'okay', 'skip') then
    raise exception 'invalid rating';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  if s.current_game <> 'positions'
     or s.phase <> 'executing'
     or (s.state ->> 'nightId') <> p_night_id then
    raise exception 'position night not executing';
  end if;

  execution_index := coalesce((s.state ->> 'executionIndex')::integer, 0);
  if execution_index < 0
     or execution_index >= jsonb_array_length(coalesce(s.state -> 'selectedIds', '[]'::jsonb)) then
    raise exception 'invalid execution index';
  end if;

  position_id := (s.state -> 'selectedIds' ->> execution_index)::integer;
  accumulated := coalesce((s.state -> 'timer' ->> 'accumulatedMs')::bigint, 0);

  if (s.state -> 'timer' ->> 'runningSince') is not null then
    elapsed := greatest(
      0,
      floor(extract(epoch from (clock_timestamp() - (s.state -> 'timer' ->> 'runningSince')::timestamptz)) * 1000)::bigint
    );
  end if;

  duration_ms := accumulated + elapsed;
  next_index := execution_index + 1;
  done := next_index >= jsonb_array_length(s.state -> 'selectedIds');

  insert into public.remote_position_history (
    couple_id,
    session_id,
    night_id,
    execution_index,
    position_id,
    duration_ms,
    rating,
    favorite,
    repeat,
    recorded_by,
    completed_at
  ) values (
    s.couple_id,
    s.id,
    p_night_id,
    execution_index,
    position_id,
    duration_ms,
    p_rating,
    coalesce(p_favorite, false),
    coalesce(p_repeat, false),
    auth.uid(),
    clock_timestamp()
  )
  on conflict (session_id, night_id, execution_index) do nothing;

  next_execution := jsonb_build_object(
    'positionId', position_id,
    'durationMs', duration_ms,
    'rating', p_rating,
    'favorite', coalesce(p_favorite, false),
    'repeat', coalesce(p_repeat, false),
    'completedAt', clock_timestamp()
  );

  update public.remote_game_sessions
  set
    phase = case when done then 'completed' else 'executing' end,
    current_player_slot = null,
    state = state || jsonb_build_object(
      'status', case when done then 'completed' else 'executing' end,
      'executionIndex', next_index,
      'timer', jsonb_build_object('runningSince', null, 'accumulatedMs', 0),
      'executions', coalesce(state -> 'executions', '[]'::jsonb) || jsonb_build_array(next_execution)
    ),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and current_game = 'positions'
    and phase = 'executing'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

-- --------------------------------------------------------------- security

revoke execute on function public.start_remote_position_night(uuid, bigint, integer, text, integer[]) from public;
revoke execute on function public.select_remote_position_card(uuid, bigint, text, integer) from public;
revoke execute on function public.deal_remote_position_candidates(uuid, bigint, text, integer[]) from public;
revoke execute on function public.start_remote_position_execution(uuid, bigint, text) from public;
revoke execute on function public.start_remote_position_timer(uuid, bigint, text) from public;
revoke execute on function public.pause_remote_position_timer(uuid, bigint, text) from public;
revoke execute on function public.finish_remote_position(uuid, bigint, text, text, boolean, boolean) from public;

grant execute on function public.start_remote_position_night(uuid, bigint, integer, text, integer[]) to authenticated;
grant execute on function public.select_remote_position_card(uuid, bigint, text, integer) to authenticated;
grant execute on function public.deal_remote_position_candidates(uuid, bigint, text, integer[]) to authenticated;
grant execute on function public.start_remote_position_execution(uuid, bigint, text) to authenticated;
grant execute on function public.start_remote_position_timer(uuid, bigint, text) to authenticated;
grant execute on function public.pause_remote_position_timer(uuid, bigint, text) to authenticated;
grant execute on function public.finish_remote_position(uuid, bigint, text, text, boolean, boolean) to authenticated;
