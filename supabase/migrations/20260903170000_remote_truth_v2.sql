-- R9: dedicated Truth / الصراحة engine on friend-based Remote Session V2.
-- Truth is intentionally different from Know Me: the answer is spoken between
-- the partners and is never sent to or stored by the app. Skip is always allowed
-- and has no penalty or negative score.

create or replace function public.remote_truth_intensity_v2(
  p_question_id text
)
returns integer
language sql
immutable
as $$
  select case
    when p_question_id ~ '^truth_r([1-9]|10)$' then 1
    when p_question_id ~ '^truth_h([1-9]|10)$' then 2
    when p_question_id ~ '^truth_a([1-9]|10)$' then 3
    else null
  end;
$$;

revoke execute on function public.remote_truth_intensity_v2(text) from public;


create or replace function public.start_locked_remote_truth_v2(
  p_session_id uuid,
  p_expected_session_revision bigint,
  p_target_count integer default 5
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  effective_level text;
  mutual_ids jsonb;
  next_state jsonb;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_target_count not in (3,5,7,10) then
    raise exception 'invalid target count';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id = p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then
    raise exception 'remote night not available';
  end if;

  if s.revision <> p_expected_session_revision then
    raise exception 'stale session revision';
  end if;

  if s.current_game is not null then
    raise exception 'game already started';
  end if;

  if s.phase <> 'game_selected' then
    raise exception 'game is not jointly confirmed';
  end if;

  select * into l
  from public.remote_night_game_lobby_v2
  where session_id = s.id
  for update;

  if l.session_id is null
     or l.locked_game <> 'truth'
     or not l.player1_confirmed
     or not l.player2_confirmed
  then
    raise exception 'truth not selected';
  end if;

  effective_level := coalesce(
    s.state #>> '{nightPreparation,effectiveLevel}',
    'romantic'
  );

  if effective_level not in ('romantic','hot','after_hours') then
    raise exception 'invalid effective level';
  end if;

  mutual_ids := coalesce(
    s.state #> '{nightPreparation,mutualIds}',
    '[]'::jsonb
  );

  if not exists (
    select 1
    from jsonb_array_elements_text(mutual_ids) m
    where m.value = 'deep_questions'
  ) then
    raise exception 'truth not allowed by mutual preferences';
  end if;

  next_state := jsonb_build_object(
    'version', 1,
    'game', 'truth',
    'targetCount', p_target_count,
    'completedRounds', 0,
    'answeredRounds', 0,
    'skippedRounds', 0,
    'answeredP1', 0,
    'answeredP2', 0,
    'skippedP1', 0,
    'skippedP2', 0,
    'effectiveLevel', effective_level,
    'usedTruthIds', '[]'::jsonb,
    'round', null
  );

  insert into public.remote_night_game_runtime_v2 as runtime (
    session_id,
    game_id,
    status,
    current_turn,
    state,
    revision,
    started_at,
    completed_at
  )
  values (
    s.id,
    'truth',
    'active',
    'player1',
    next_state,
    0,
    now(),
    null
  )
  on conflict(session_id)
  do update set
    game_id = excluded.game_id,
    status = 'active',
    current_turn = 'player1',
    state = excluded.state,
    revision = runtime.revision + 1,
    started_at = now(),
    completed_at = null;

  update public.remote_night_sessions_v2
  set
    status = 'active',
    current_game = 'truth',
    phase = 'game_selected',
    revision = revision + 1,
    started_at = coalesce(started_at,now())
  where id = s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;


create or replace function public.remote_truth_draw_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_question_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  st jsonb;
  my_slot text;
  intensity integer;
begin
  r := public.assert_remote_runtime_v2(
    p_session_id,
    p_expected_runtime_revision
  );

  if r.game_id <> 'truth' or r.status <> 'active' then
    raise exception 'truth not active';
  end if;

  st := r.state;

  if st -> 'round' is not null
     and jsonb_typeof(st -> 'round') <> 'null'
  then
    raise exception 'finish current truth first';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id = p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());

  if r.current_turn <> my_slot then
    raise exception 'not your turn';
  end if;

  intensity := public.remote_truth_intensity_v2(p_question_id);

  if intensity is null then
    raise exception 'invalid truth id';
  end if;

  if not public.remote_level_allows_intensity_v2(
    st ->> 'effectiveLevel',
    intensity
  ) then
    raise exception 'truth exceeds mutual level';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(
      coalesce(st -> 'usedTruthIds','[]'::jsonb)
    ) u
    where u.value = p_question_id
  ) then
    raise exception 'truth already used';
  end if;

  st := jsonb_set(
    st,
    '{round}',
    jsonb_build_object(
      'questionId', p_question_id,
      'targetSlot', r.current_turn,
      'status', 'prompted'
    ),
    true
  );

  update public.remote_night_game_runtime_v2
  set
    state = st,
    revision = revision + 1
  where session_id = p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;


create or replace function public.remote_truth_finish_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_skipped boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  st jsonb;
  my_slot text;
  target_slot text;
  question_id text;
  completed_count integer;
  answered_count integer;
  skipped_count integer;
  per_player_count integer;
  next_slot text;
begin
  r := public.assert_remote_runtime_v2(
    p_session_id,
    p_expected_runtime_revision
  );

  if r.game_id <> 'truth' or r.status <> 'active' then
    raise exception 'truth not active';
  end if;

  st := r.state;

  if st #>> '{round,status}' <> 'prompted' then
    raise exception 'no active truth question';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id = p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  target_slot := st #>> '{round,targetSlot}';

  if my_slot <> target_slot then
    raise exception 'not the target player';
  end if;

  question_id := st #>> '{round,questionId}';

  completed_count := coalesce((st ->> 'completedRounds')::integer,0) + 1;
  answered_count := coalesce((st ->> 'answeredRounds')::integer,0);
  skipped_count := coalesce((st ->> 'skippedRounds')::integer,0);

  if coalesce(p_skipped,false) then
    skipped_count := skipped_count + 1;
  else
    answered_count := answered_count + 1;
  end if;

  st := jsonb_set(st,'{completedRounds}',to_jsonb(completed_count),true);
  st := jsonb_set(st,'{answeredRounds}',to_jsonb(answered_count),true);
  st := jsonb_set(st,'{skippedRounds}',to_jsonb(skipped_count),true);

  if target_slot = 'player1' then
    if coalesce(p_skipped,false) then
      per_player_count := coalesce((st ->> 'skippedP1')::integer,0) + 1;
      st := jsonb_set(st,'{skippedP1}',to_jsonb(per_player_count),true);
    else
      per_player_count := coalesce((st ->> 'answeredP1')::integer,0) + 1;
      st := jsonb_set(st,'{answeredP1}',to_jsonb(per_player_count),true);
    end if;
  else
    if coalesce(p_skipped,false) then
      per_player_count := coalesce((st ->> 'skippedP2')::integer,0) + 1;
      st := jsonb_set(st,'{skippedP2}',to_jsonb(per_player_count),true);
    else
      per_player_count := coalesce((st ->> 'answeredP2')::integer,0) + 1;
      st := jsonb_set(st,'{answeredP2}',to_jsonb(per_player_count),true);
    end if;
  end if;

  st := jsonb_set(
    st,
    '{usedTruthIds}',
    coalesce(st -> 'usedTruthIds','[]'::jsonb)
      || to_jsonb(array[question_id]),
    true
  );

  st := jsonb_set(
    st,
    '{lastResult}',
    jsonb_build_object(
      'questionId', question_id,
      'targetSlot', target_slot,
      'skipped', coalesce(p_skipped,false),
      'answerStored', false
    ),
    true
  );

  st := jsonb_set(st,'{round}','null'::jsonb,true);

  if completed_count >= (st ->> 'targetCount')::integer then
    update public.remote_night_game_runtime_v2
    set
      state = st,
      status = 'completed',
      current_turn = null,
      revision = revision + 1,
      completed_at = now()
    where session_id = p_session_id;
  else
    next_slot := public.remote_v2_other_slot(target_slot);

    update public.remote_night_game_runtime_v2
    set
      state = st,
      current_turn = next_slot,
      revision = revision + 1
    where session_id = p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;


revoke execute on function public.start_locked_remote_truth_v2(uuid,bigint,integer) from public;
revoke execute on function public.remote_truth_draw_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_truth_finish_v2(uuid,bigint,boolean) from public;

grant execute on function public.start_locked_remote_truth_v2(uuid,bigint,integer) to authenticated;
grant execute on function public.remote_truth_draw_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_truth_finish_v2(uuid,bigint,boolean) to authenticated;
