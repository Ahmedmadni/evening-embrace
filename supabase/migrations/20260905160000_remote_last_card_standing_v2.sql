-- R11: Last Card Standing / الكارت الأخير on Remote Session V2.
-- Position cards form an 8 -> 4 -> 2 -> 1 tournament. Each match uses private
-- simultaneous votes. A split vote is resolved by a server-side die only to decide
-- which candidate advances; the champion is never forced into execution.

-- Extend the shared lobby/runtime game-id checks without touching unrelated checks.
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.remote_night_game_lobby_v2'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%proposed_game%'
      and pg_get_constraintdef(oid) like '%mixed%'
  loop
    execute format('alter table public.remote_night_game_lobby_v2 drop constraint %I', c.conname);
  end loop;

  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.remote_night_game_lobby_v2'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%locked_game%'
      and pg_get_constraintdef(oid) like '%mixed%'
  loop
    execute format('alter table public.remote_night_game_lobby_v2 drop constraint %I', c.conname);
  end loop;

  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.remote_night_game_runtime_v2'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%game_id%'
      and pg_get_constraintdef(oid) like '%mixed%'
  loop
    execute format('alter table public.remote_night_game_runtime_v2 drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check
    check (proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed','last_card_standing'
    )),
  add constraint remote_night_game_lobby_v2_locked_game_check
    check (locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed','last_card_standing'
    ));

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check
    check (game_id in (
      'board','know_me','truth','dare','positions','commands','mixed','last_card_standing'
    ));


create or replace function public.remote_game_lobby_allowed_ids_v2(p_session_id uuid)
returns text[]
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  mutual_ids text[] := array[]::text[];
  result text[] := array['board']::text[];
begin
  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  if s.id is null then raise exception 'remote night not found'; end if;

  select coalesce(array_agg(value::text),array[]::text[])
  into mutual_ids
  from jsonb_array_elements_text(
    coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb)
  );

  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids) then
    result := array_append(result,'know_me');
  end if;

  if 'deep_questions'=any(mutual_ids) then
    result := array_append(result,'truth');
  end if;

  if 'light_dares'=any(mutual_ids) or 'bold_dares'=any(mutual_ids) then
    result := array_append(result,'dare');
  end if;

  if 'private_rewards'=any(mutual_ids) then
    result := array_append(result,'positions');
    result := array_append(result,'last_card_standing');
  end if;

  if 'winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids) then
    result := array_append(result,'commands');
  end if;

  if 'private_rewards'=any(mutual_ids)
     and ('winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids)) then
    result := array_append(result,'mixed');
  end if;

  return result;
end;
$$;

revoke execute on function public.remote_game_lobby_allowed_ids_v2(uuid) from public;


create or replace function public.propose_remote_game_v2(
  p_session_id uuid,
  p_game_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  allowed_ids text[];
  my_slot text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  if p_game_id not in (
    'board','know_me','truth','dare','positions','commands','mixed','last_card_standing'
  ) then
    raise exception 'invalid game';
  end if;

  s := public.assert_remote_game_lobby_ready_v2(p_session_id);
  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);

  if not (p_game_id=any(allowed_ids)) then
    raise exception 'game not allowed by mutual preferences';
  end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;

  insert into public.remote_night_game_lobby_v2 as lobby(
    session_id,proposed_game,proposed_by,proposal_version,
    player1_confirmed,player2_confirmed,locked_game
  ) values(
    s.id,p_game_id,auth.uid(),1,
    my_slot='player1',my_slot='player2',null
  )
  on conflict(session_id) do update set
    proposed_game=excluded.proposed_game,
    proposed_by=excluded.proposed_by,
    proposal_version=lobby.proposal_version+1,
    player1_confirmed=(my_slot='player1'),
    player2_confirmed=(my_slot='player2'),
    locked_game=null;

  perform public.sync_remote_game_lobby_v2(s.id);
  return public.get_remote_game_lobby_v2(s.id);
end;
$$;

revoke execute on function public.propose_remote_game_v2(uuid,text) from public;
grant execute on function public.propose_remote_game_v2(uuid,text) to authenticated;


create or replace function public.start_locked_remote_last_card_v2(
  p_session_id uuid,
  p_expected_session_revision bigint,
  p_active_position_ids jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  sampled jsonb;
  next_state jsonb;
  a_id integer;
  b_id integer;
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
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase <> 'game_selected' then raise exception 'game is not jointly confirmed'; end if;

  select * into l
  from public.remote_night_game_lobby_v2
  where session_id=s.id
  for update;

  if l.session_id is null
     or l.locked_game <> 'last_card_standing'
     or not l.player1_confirmed
     or not l.player2_confirmed
  then
    raise exception 'last card standing not jointly confirmed';
  end if;

  if not ('last_card_standing'=any(public.remote_game_lobby_allowed_ids_v2(s.id))) then
    raise exception 'last card standing not allowed by mutual preferences';
  end if;

  if p_active_position_ids is null
     or jsonb_typeof(p_active_position_ids) <> 'array'
     or jsonb_array_length(p_active_position_ids) < 8
  then
    raise exception 'not enough active position cards';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_active_position_ids) e
    where jsonb_typeof(e.value) <> 'number'
       or (e.value::text)::integer <= 0
  ) then
    raise exception 'invalid position pool';
  end if;

  sampled := public.remote_game_resolve_card_pool_v2(
    p_active_position_ids,
    '[]'::jsonb,
    8
  );

  if jsonb_array_length(sampled) <> 8 then
    raise exception 'not enough distinct position cards';
  end if;

  a_id := (sampled->>0)::integer;
  b_id := (sampled->>1)::integer;

  next_state := public.remote_game_init_elimination_state_v2(sampled)
    || jsonb_build_object(
      'version',1,
      'game','last_card_standing',
      'phase','voting',
      'round',1,
      'roundCandidates',sampled,
      'roundWinners','[]'::jsonb,
      'matchIndex',0,
      'match',jsonb_build_object(
        'a',a_id,
        'b',b_id,
        'choiceKey','last_card:r1:m0',
        'status','voting'
      ),
      'lastResult',null,
      'champion',null,
      'outcome',null
    );

  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id
    and game_id='last_card_standing';

  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(
    s.id,'last_card_standing','active',null,next_state,0,now(),null
  )
  on conflict(session_id) do update set
    game_id=excluded.game_id,
    status='active',
    current_turn=null,
    state=excluded.state,
    revision=runtime.revision+1,
    started_at=now(),
    completed_at=null;

  update public.remote_night_sessions_v2
  set
    status='active',
    current_game='last_card_standing',
    phase='game_selected',
    revision=revision+1,
    started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;


create or replace function public.remote_last_card_vote_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_position_id integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  st jsonb;
  choice_key text;
  a_id integer;
  b_id integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'last_card_standing' or r.status <> 'active' then
    raise exception 'last card standing not active';
  end if;

  st := r.state;
  if st->>'phase' <> 'voting' then raise exception 'match not accepting votes'; end if;

  choice_key := st #>> '{match,choiceKey}';
  a_id := (st #>> '{match,a}')::integer;
  b_id := (st #>> '{match,b}')::integer;

  if choice_key is null or p_position_id not in (a_id,b_id) then
    raise exception 'invalid tournament vote';
  end if;

  return public.remote_game_secret_choice_submit_v2(
    p_session_id,
    p_expected_runtime_revision,
    choice_key,
    jsonb_build_object('positionId',p_position_id)
  );
end;
$$;


create or replace function public.remote_last_card_resolve_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  st jsonb;
  choice_key text;
  a_id integer;
  b_id integer;
  vote_p1 integer;
  vote_p2 integer;
  row_count integer;
  winner_id integer;
  die_roll integer := null;
  resolution_method text;
  current_round integer;
  match_index integer;
  matches_in_round integer;
  next_match_index integer;
  next_round integer;
  round_candidates jsonb;
  round_winners jsonb;
  next_a integer;
  next_b integer;
  next_choice_key text;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'last_card_standing' or r.status <> 'active' then
    raise exception 'last card standing not active';
  end if;

  st := r.state;
  if st->>'phase' <> 'voting' then raise exception 'match not ready to resolve'; end if;

  choice_key := st #>> '{match,choiceKey}';
  a_id := (st #>> '{match,a}')::integer;
  b_id := (st #>> '{match,b}')::integer;

  select count(*)
  into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id='last_card_standing'
    and choice_key=remote_last_card_resolve_v2.choice_key;

  if row_count <> 2 then
    raise exception 'both players must lock before reveal';
  end if;

  select (payload->>'positionId')::integer
  into vote_p1
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id='last_card_standing'
    and choice_key=remote_last_card_resolve_v2.choice_key
    and owner_slot='player1';

  select (payload->>'positionId')::integer
  into vote_p2
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id='last_card_standing'
    and choice_key=remote_last_card_resolve_v2.choice_key
    and owner_slot='player2';

  if vote_p1 not in (a_id,b_id) or vote_p2 not in (a_id,b_id) then
    raise exception 'invalid locked tournament vote';
  end if;

  update public.remote_night_game_secret_choices_v2
  set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id
    and game_id='last_card_standing'
    and choice_key=remote_last_card_resolve_v2.choice_key;

  if vote_p1=vote_p2 then
    winner_id := vote_p1;
    resolution_method := 'matched_vote';
  else
    die_roll := public.remote_game_rng_int_v2(1,6);
    winner_id := case when die_roll <= 3 then a_id else b_id end;
    resolution_method := 'server_die';
  end if;

  current_round := coalesce((st->>'round')::integer,1);
  match_index := coalesce((st->>'matchIndex')::integer,0);
  round_candidates := coalesce(st->'roundCandidates','[]'::jsonb);
  round_winners := coalesce(st->'roundWinners','[]'::jsonb) || jsonb_build_array(winner_id);
  matches_in_round := jsonb_array_length(round_candidates) / 2;

  st := jsonb_set(st,'{roundWinners}',round_winners,true);
  st := jsonb_set(
    st,
    '{lastResult}',
    jsonb_build_object(
      'choiceKey',choice_key,
      'a',a_id,
      'b',b_id,
      'voteP1',vote_p1,
      'voteP2',vote_p2,
      'winner',winner_id,
      'method',resolution_method,
      'dieRoll',die_roll
    ),
    true
  );

  if match_index + 1 < matches_in_round then
    next_match_index := match_index + 1;
    next_a := (round_candidates->>(next_match_index*2))::integer;
    next_b := (round_candidates->>(next_match_index*2+1))::integer;
    next_choice_key := format('last_card:r%s:m%s',current_round,next_match_index);

    st := jsonb_set(st,'{matchIndex}',to_jsonb(next_match_index),true);
    st := jsonb_set(
      st,
      '{match}',
      jsonb_build_object(
        'a',next_a,
        'b',next_b,
        'choiceKey',next_choice_key,
        'status','voting'
      ),
      true
    );

    update public.remote_night_game_runtime_v2
    set state=st,revision=revision+1
    where session_id=p_session_id;

  elsif jsonb_array_length(round_winners)=1 then
    st := jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st := jsonb_set(st,'{champion}',to_jsonb(winner_id),true);
    st := jsonb_set(st,'{match}','null'::jsonb,true);
    st := jsonb_set(
      st,
      '{outcome}',
      jsonb_build_object(
        'type','shared',
        'reason','last_card_champion',
        'championPositionId',winner_id
      ),
      true
    );

    update public.remote_night_game_runtime_v2
    set
      state=st,
      status='completed',
      current_turn=null,
      revision=revision+1,
      completed_at=now()
    where session_id=p_session_id;

  else
    next_round := current_round + 1;
    next_a := (round_winners->>0)::integer;
    next_b := (round_winners->>1)::integer;
    next_choice_key := format('last_card:r%s:m0',next_round);

    st := jsonb_set(st,'{round}',to_jsonb(next_round),true);
    st := jsonb_set(st,'{roundCandidates}',round_winners,true);
    st := jsonb_set(st,'{roundWinners}','[]'::jsonb,true);
    st := jsonb_set(st,'{matchIndex}',to_jsonb(0),true);
    st := jsonb_set(
      st,
      '{match}',
      jsonb_build_object(
        'a',next_a,
        'b',next_b,
        'choiceKey',next_choice_key,
        'status','voting'
      ),
      true
    );

    update public.remote_night_game_runtime_v2
    set state=st,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;


revoke execute on function public.start_locked_remote_last_card_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.remote_last_card_vote_v2(uuid,bigint,integer) from public;
revoke execute on function public.remote_last_card_resolve_v2(uuid,bigint) from public;

grant execute on function public.start_locked_remote_last_card_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.remote_last_card_vote_v2(uuid,bigint,integer) to authenticated;
grant execute on function public.remote_last_card_resolve_v2(uuid,bigint) to authenticated;
