-- R13: Secret Sequence / الخطة السرية on Remote Session V2.
-- Each player privately locks a three-card plan using mutually allowed assets.
-- The server reveals one stage at a time, both players privately vote on the
-- two revealed proposals, and only a matching vote adds an item to the shared
-- sequence. A shared match is still a suggestion, never blanket execution consent.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check
    check (proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence'
    )),
  add constraint remote_night_game_lobby_v2_locked_game_check
    check (locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence'
    ));

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check
    check (game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence'
    ));


create or replace function public.remote_secret_sequence_allowed_kinds_v2(
  p_session_id uuid
)
returns text[]
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  mutual_ids text[] := array[]::text[];
  result text[] := array[]::text[];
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

  if 'private_rewards'=any(mutual_ids) then
    result := array_append(result,'position');
  end if;

  if 'light_dares'=any(mutual_ids) or 'bold_dares'=any(mutual_ids) then
    result := array_append(result,'dare');
  end if;

  if 'winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids) then
    result := array_append(result,'command');
  end if;

  return result;
end;
$$;

revoke execute on function public.remote_secret_sequence_allowed_kinds_v2(uuid) from public;
revoke execute on function public.remote_secret_sequence_allowed_kinds_v2(uuid) from authenticated;


create or replace function public.remote_secret_sequence_command_intensity_v2(
  p_intensity text
)
returns integer
language sql
immutable
as $$
  select case p_intensity
    when 'romantic' then 1
    when 'bold' then 2
    when 'very_bold' then 3
    else null
  end;
$$;

revoke execute on function public.remote_secret_sequence_command_intensity_v2(text) from public;
revoke execute on function public.remote_secret_sequence_command_intensity_v2(text) from authenticated;


create or replace function public.remote_secret_sequence_dare_category_v2(
  p_dare_id text
)
returns text
language sql
immutable
as $$
  select case
    when p_dare_id = any(array[
      'dare_r1','dare_r2','dare_r6','dare_r9','dare_r14',
      'dare_h1','dare_h6','dare_h10','dare_h15',
      'dare_a2','dare_a6','dare_a9','dare_a13'
    ]) then 'romance'
    when p_dare_id = any(array[
      'dare_r5','dare_r8','dare_r12',
      'dare_h4','dare_h9','dare_h14'
    ]) then 'fun'
    when p_dare_id = any(array[
      'dare_r3','dare_r7','dare_r11','dare_r15',
      'dare_h2','dare_h7','dare_h12',
      'dare_a3','dare_a8','dare_a12'
    ]) then 'connection'
    when p_dare_id = any(array[
      'dare_r4','dare_r10',
      'dare_h5','dare_h11',
      'dare_a5','dare_a11','dare_a15'
    ]) then 'surprise'
    when p_dare_id = any(array[
      'dare_r13',
      'dare_h3','dare_h8','dare_h13',
      'dare_a1','dare_a4','dare_a7','dare_a10','dare_a14'
    ]) then 'private'
    when p_dare_id = any(array['dare_c1','dare_c2','dare_c3']) then 'command'
    else null
  end;
$$;

revoke execute on function public.remote_secret_sequence_dare_category_v2(text) from public;
revoke execute on function public.remote_secret_sequence_dare_category_v2(text) from authenticated;


create or replace function public.remote_secret_sequence_dare_allowed_v2(
  p_dare_id text,
  p_level text,
  p_mutual_ids jsonb
)
returns boolean
language plpgsql
immutable
as $$
declare
  intensity integer;
  category text;
  mutual text[] := array[]::text[];
begin
  intensity := public.remote_dare_intensity_v2(p_dare_id);
  category := public.remote_secret_sequence_dare_category_v2(p_dare_id);

  if intensity is null or category is null then return false; end if;
  if not public.remote_level_allows_intensity_v2(p_level,intensity) then return false; end if;

  select coalesce(array_agg(value::text),array[]::text[])
  into mutual
  from jsonb_array_elements_text(coalesce(p_mutual_ids,'[]'::jsonb));

  if category in ('romance','fun','connection') then
    return 'light_dares'=any(mutual) or 'bold_dares'=any(mutual);
  elsif category='surprise' then
    return 'surprise_round'=any(mutual)
      or 'light_dares'=any(mutual)
      or 'bold_dares'=any(mutual);
  elsif category='private' then
    return 'private_rewards'=any(mutual)
      or 'bold_dares'=any(mutual);
  elsif category='command' then
    return 'winner_command'=any(mutual)
      or 'light_dares'=any(mutual)
      or 'bold_dares'=any(mutual);
  end if;

  return false;
end;
$$;

revoke execute on function public.remote_secret_sequence_dare_allowed_v2(text,text,jsonb) from public;
revoke execute on function public.remote_secret_sequence_dare_allowed_v2(text,text,jsonb) from authenticated;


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
  sequence_kinds text[] := array[]::text[];
  result text[] := array['board','dice_duel']::text[];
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

  sequence_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(sequence_kinds) >= 2 then
    result := array_append(result,'secret_sequence');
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
    'board','know_me','truth','dare','positions','commands','mixed',
    'last_card_standing','dice_duel','secret_sequence'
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


-- Specialized games validate their own payloads before writing to the shared
-- private-choice table. Direct generic submission/reveal is blocked for R13.
create or replace function public.remote_game_secret_choice_submit_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice_key text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  my_slot text;
begin
  if p_choice_key is null
     or char_length(p_choice_key) not between 1 and 64
     or p_choice_key !~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$'
  then
    raise exception 'invalid secret choice key';
  end if;

  if p_payload is null or jsonb_typeof(p_payload)='null' then
    raise exception 'secret choice payload required';
  end if;

  if octet_length(p_payload::text) > 4096 then
    raise exception 'secret choice payload too large';
  end if;

  r := public.assert_remote_runtime_v2(
    p_session_id,
    p_expected_runtime_revision
  );

  if r.status <> 'active' then
    raise exception 'game runtime not active';
  end if;

  if r.game_id='secret_sequence' then
    raise exception 'use secret sequence rpc';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,r.game_id,p_choice_key,my_slot,auth.uid(),p_payload,now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;

  if not found then raise exception 'secret choice already locked'; end if;

  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=s.id;

  return public.remote_game_secret_choice_status_v2(s.id,p_choice_key);
end;
$$;


create or replace function public.remote_game_secret_choice_reveal_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  p1 jsonb;
  p2 jsonb;
  row_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id='secret_sequence' then raise exception 'use secret sequence rpc'; end if;

  select count(*) into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key;

  if row_count <> 2 then raise exception 'both players must lock before reveal'; end if;

  select payload into p1
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id
    and choice_key=p_choice_key and owner_slot='player1';

  select payload into p2
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id
    and choice_key=p_choice_key and owner_slot='player2';

  if p1 is null or p2 is null then raise exception 'both players must lock before reveal'; end if;

  update public.remote_night_game_secret_choices_v2
  set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;

  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=p_session_id;

  return jsonb_build_object(
    'choiceKey',p_choice_key,'gameId',r.game_id,
    'player1',p1,'player2',p2,'revealed',true
  );
end;
$$;

revoke execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) from public;
revoke execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) from public;
grant execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) to authenticated;
grant execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) to authenticated;


create or replace function public.start_locked_remote_secret_sequence_v2(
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
  allowed_kinds text[];
  effective_level text;
  mutual_ids jsonb;
  normalized_positions jsonb := '[]'::jsonb;
  next_state jsonb;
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
     or l.locked_game <> 'secret_sequence'
     or not l.player1_confirmed
     or not l.player2_confirmed
  then
    raise exception 'secret sequence not jointly confirmed';
  end if;

  allowed_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(allowed_kinds) < 2 then
    raise exception 'secret sequence needs two mutual asset types';
  end if;

  effective_level := coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic');
  mutual_ids := coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb);

  if effective_level not in ('romantic','hot','after_hours') then
    raise exception 'invalid effective level';
  end if;

  if 'position'=any(allowed_kinds) then
    if p_active_position_ids is null or jsonb_typeof(p_active_position_ids) <> 'array' then
      raise exception 'active position pool required';
    end if;

    if exists (
      select 1
      from jsonb_array_elements(p_active_position_ids) e
      where jsonb_typeof(e.value) <> 'number'
         or (e.value::text)::integer <= 0
    ) then
      raise exception 'invalid position pool';
    end if;

    select coalesce(jsonb_agg(to_jsonb(id) order by id),'[]'::jsonb)
    into normalized_positions
    from (
      select distinct (e.value::text)::integer as id
      from jsonb_array_elements(p_active_position_ids) e
    ) q;

    if jsonb_array_length(normalized_positions) < 3 then
      raise exception 'not enough active position cards';
    end if;
  end if;

  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='secret_sequence';

  next_state := jsonb_build_object(
    'version',1,
    'game','secret_sequence',
    'phase','planning',
    'stageIndex',0,
    'allowedKinds',to_jsonb(allowed_kinds),
    'effectiveLevel',effective_level,
    'mutualIds',mutual_ids,
    'activePositionIds',normalized_positions,
    'currentStage',null,
    'lastStage',null,
    'stageResults','[]'::jsonb,
    'selectedItems','[]'::jsonb,
    'decisionLocks',jsonb_build_object('player1',false,'player2',false),
    'outcome',null
  );

  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(
    s.id,'secret_sequence','active',null,next_state,0,now(),null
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
    current_game='secret_sequence',
    phase='game_selected',
    revision=revision+1,
    started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;


create or replace function public.get_remote_secret_sequence_assets_v2(
  p_session_id uuid
)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  my_slot text;
  partner_slot text;
  allowed_kinds jsonb;
  level text;
  commands jsonb := '[]'::jsonb;
  plan_my boolean := false;
  plan_partner boolean := false;
  stage_key text;
  vote_my boolean := false;
  vote_partner boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);

  if s.id is null then raise exception 'remote night not available'; end if;

  select * into r
  from public.remote_night_game_runtime_v2
  where session_id=s.id and game_id='secret_sequence';

  if r.session_id is null then raise exception 'secret sequence not active'; end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  partner_slot := public.remote_v2_other_slot(my_slot);
  allowed_kinds := coalesce(r.state->'allowedKinds','[]'::jsonb);
  level := coalesce(r.state->>'effectiveLevel','romantic');

  if exists (
    select 1 from jsonb_array_elements_text(allowed_kinds) x where x.value='command'
  ) then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',c.id,
      'text',c.text_snapshot,
      'intensity',c.intensity,
      'selectionOrder',c.selection_order
    ) order by c.selection_order),'[]'::jsonb)
    into commands
    from public.remote_night_command_snapshots c
    where c.session_id=s.id
      and c.owner_user_id=auth.uid()
      and public.remote_level_allows_intensity_v2(
        level,
        public.remote_secret_sequence_command_intensity_v2(c.intensity)
      );
  end if;

  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=partner_slot),false)
  into plan_my,plan_partner
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id
    and game_id='secret_sequence'
    and choice_key='secret_sequence:plan';

  stage_key := format('secret_sequence:stage:%s',coalesce((r.state->>'stageIndex')::integer,0));

  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=partner_slot),false)
  into vote_my,vote_partner
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id
    and game_id='secret_sequence'
    and choice_key=stage_key;

  return jsonb_build_object(
    'sessionId',s.id,
    'mySlot',my_slot,
    'phase',r.state->>'phase',
    'stageIndex',coalesce((r.state->>'stageIndex')::integer,0),
    'effectiveLevel',level,
    'mutualIds',coalesce(r.state->'mutualIds','[]'::jsonb),
    'allowedKinds',allowed_kinds,
    'positionIds',coalesce(r.state->'activePositionIds','[]'::jsonb),
    'myCommands',commands,
    'myPlanLocked',plan_my,
    'partnerPlanLocked',plan_partner,
    'bothPlansLocked',plan_my and plan_partner,
    'myStageVoteLocked',vote_my,
    'partnerStageVoteLocked',vote_partner
  );
end;
$$;


create or replace function public.remote_secret_sequence_lock_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_plan jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  my_slot text;
  allowed_kinds text[] := array[]::text[];
  level text;
  mutual_ids jsonb;
  item jsonb;
  kind text;
  item_id text;
  duplicate_key text;
  seen_keys text[] := array[]::text[];
  command_count integer;
  position_id integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'secret_sequence' or r.status <> 'active' then
    raise exception 'secret sequence not active';
  end if;

  if r.state->>'phase' <> 'planning' then
    raise exception 'secret sequence planning is closed';
  end if;

  if p_plan is null
     or jsonb_typeof(p_plan) <> 'array'
     or jsonb_array_length(p_plan) <> 3
  then
    raise exception 'secret sequence plan needs three items';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  select coalesce(array_agg(value::text),array[]::text[])
  into allowed_kinds
  from jsonb_array_elements_text(coalesce(r.state->'allowedKinds','[]'::jsonb));

  level := coalesce(r.state->>'effectiveLevel','romantic');
  mutual_ids := coalesce(r.state->'mutualIds','[]'::jsonb);

  for item in select value from jsonb_array_elements(p_plan)
  loop
    if jsonb_typeof(item) <> 'object' then raise exception 'invalid secret sequence item'; end if;

    kind := item->>'kind';
    item_id := item->>'id';

    if kind not in ('position','dare','command') or item_id is null then
      raise exception 'invalid secret sequence item';
    end if;

    if not (kind=any(allowed_kinds)) then
      raise exception 'secret sequence item not mutually allowed';
    end if;

    duplicate_key := kind || ':' || item_id;
    if duplicate_key=any(seen_keys) then raise exception 'duplicate secret sequence item'; end if;
    seen_keys := array_append(seen_keys,duplicate_key);

    if kind='position' then
      if item_id !~ '^[0-9]+$' then raise exception 'invalid position item'; end if;
      position_id := item_id::integer;

      if not exists (
        select 1
        from jsonb_array_elements_text(coalesce(r.state->'activePositionIds','[]'::jsonb)) x
        where x.value::integer=position_id
      ) then
        raise exception 'position item not active';
      end if;

    elsif kind='dare' then
      if not public.remote_secret_sequence_dare_allowed_v2(item_id,level,mutual_ids) then
        raise exception 'dare item not mutually allowed';
      end if;

    else
      if item_id !~ '^[0-9a-fA-F-]{36}$' then raise exception 'invalid command item'; end if;

      select count(*) into command_count
      from public.remote_night_command_snapshots c
      where c.id=item_id::uuid
        and c.session_id=s.id
        and c.owner_user_id=auth.uid()
        and public.remote_level_allows_intensity_v2(
          level,
          public.remote_secret_sequence_command_intensity_v2(c.intensity)
        );

      if command_count <> 1 then raise exception 'command item not available'; end if;
    end if;
  end loop;

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,'secret_sequence','secret_sequence:plan',my_slot,auth.uid(),
    jsonb_build_object('items',p_plan),now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;

  if not found then raise exception 'secret sequence plan already locked'; end if;

  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=s.id;

  return public.get_remote_secret_sequence_assets_v2(s.id);
end;
$$;


create or replace function public.remote_secret_sequence_public_item_v2(
  p_session_id uuid,
  p_owner_slot text,
  p_item jsonb
)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  owner_id uuid;
  kind text;
  item_id text;
  cmd public.remote_night_command_snapshots;
begin
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if s.id is null then raise exception 'remote night not found'; end if;

  owner_id := case when p_owner_slot='player1' then s.player1_id else s.player2_id end;
  kind := p_item->>'kind';
  item_id := p_item->>'id';

  if kind='position' then
    return jsonb_build_object('kind','position','id',item_id::integer);
  elsif kind='dare' then
    return jsonb_build_object('kind','dare','id',item_id);
  elsif kind='command' then
    select * into cmd
    from public.remote_night_command_snapshots c
    where c.id=item_id::uuid
      and c.session_id=p_session_id
      and c.owner_user_id=owner_id;

    if cmd.id is null then raise exception 'command snapshot missing'; end if;

    return jsonb_build_object(
      'kind','command','id',cmd.id,
      'text',cmd.text_snapshot,
      'intensity',cmd.intensity
    );
  end if;

  raise exception 'invalid secret sequence item';
end;
$$;

revoke execute on function public.remote_secret_sequence_public_item_v2(uuid,text,jsonb) from public;
revoke execute on function public.remote_secret_sequence_public_item_v2(uuid,text,jsonb) from authenticated;


create or replace function public.remote_secret_sequence_reveal_next_v2(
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
  p1 jsonb;
  p2 jsonb;
  stage_index integer;
  p1_item jsonb;
  p2_item jsonb;
  public_p1 jsonb;
  public_p2 jsonb;
  row_count integer;
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'secret_sequence' or r.status <> 'active' then
    raise exception 'secret sequence not active';
  end if;

  if r.state->>'phase' not in ('planning','ready_reveal') then
    raise exception 'secret sequence stage not ready to reveal';
  end if;

  select count(*) into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id='secret_sequence'
    and choice_key='secret_sequence:plan';

  if row_count <> 2 then raise exception 'both secret sequence plans must be locked'; end if;

  select payload into p1
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id='secret_sequence'
    and choice_key='secret_sequence:plan' and owner_slot='player1';

  select payload into p2
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id='secret_sequence'
    and choice_key='secret_sequence:plan' and owner_slot='player2';

  stage_index := coalesce((r.state->>'stageIndex')::integer,0);
  if stage_index < 0 or stage_index > 2 then raise exception 'secret sequence already complete'; end if;

  p1_item := p1 #> array['items',stage_index::text];
  p2_item := p2 #> array['items',stage_index::text];

  if p1_item is null or p2_item is null then raise exception 'secret sequence plan is incomplete'; end if;

  public_p1 := public.remote_secret_sequence_public_item_v2(p_session_id,'player1',p1_item);
  public_p2 := public.remote_secret_sequence_public_item_v2(p_session_id,'player2',p2_item);

  if stage_index=2 then
    update public.remote_night_game_secret_choices_v2
    set revealed_at=coalesce(revealed_at,now())
    where session_id=p_session_id
      and game_id='secret_sequence'
      and choice_key='secret_sequence:plan';
  end if;

  st := r.state;
  st := jsonb_set(st,'{phase}',to_jsonb('stage_decision'::text),true);
  st := jsonb_set(
    st,'{currentStage}',
    jsonb_build_object(
      'index',stage_index,
      'player1',public_p1,
      'player2',public_p2
    ),true
  );
  st := jsonb_set(st,'{decisionLocks}',jsonb_build_object('player1',false,'player2',false),true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;


create or replace function public.remote_secret_sequence_vote_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  my_slot text;
  stage_index integer;
  stage_key text;
  row_count integer;
  vote_p1 text;
  vote_p2 text;
  result_name text;
  selected_slot text := null;
  selected_item jsonb := null;
  st jsonb;
  stage_results jsonb;
  selected_items jsonb;
  completed boolean := false;
  outcome jsonb;
begin
  if p_choice not in ('player1','player2','skip') then
    raise exception 'invalid secret sequence stage choice';
  end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'secret_sequence' or r.status <> 'active' then
    raise exception 'secret sequence not active';
  end if;

  if r.state->>'phase' <> 'stage_decision' then
    raise exception 'secret sequence stage is not accepting votes';
  end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  stage_index := coalesce((r.state->>'stageIndex')::integer,0);
  stage_key := format('secret_sequence:stage:%s',stage_index);

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,'secret_sequence',stage_key,my_slot,auth.uid(),
    jsonb_build_object('choice',p_choice),now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;

  if not found then raise exception 'secret sequence stage vote already locked'; end if;

  st := r.state;
  st := jsonb_set(
    st,
    array['decisionLocks',my_slot],
    'true'::jsonb,
    true
  );

  select count(*) into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='secret_sequence' and choice_key=stage_key;

  if row_count < 2 then
    update public.remote_night_game_runtime_v2
    set state=st,revision=revision+1
    where session_id=s.id;

    return public.get_remote_game_runtime_v2(s.id);
  end if;

  select payload->>'choice' into vote_p1
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='secret_sequence'
    and choice_key=stage_key and owner_slot='player1';

  select payload->>'choice' into vote_p2
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='secret_sequence'
    and choice_key=stage_key and owner_slot='player2';

  update public.remote_night_game_secret_choices_v2
  set revealed_at=coalesce(revealed_at,now())
  where session_id=s.id and game_id='secret_sequence' and choice_key=stage_key;

  if vote_p1=vote_p2 and vote_p1 in ('player1','player2') then
    result_name := 'matched';
    selected_slot := vote_p1;
    selected_item := st #> array['currentStage',selected_slot];
  elsif vote_p1='skip' and vote_p2='skip' then
    result_name := 'skipped';
  else
    result_name := 'no_match';
  end if;

  stage_results := coalesce(st->'stageResults','[]'::jsonb)
    || jsonb_build_array(jsonb_build_object(
      'index',stage_index,
      'player1',st #> '{currentStage,player1}',
      'player2',st #> '{currentStage,player2}',
      'voteP1',vote_p1,
      'voteP2',vote_p2,
      'result',result_name,
      'selectedSlot',selected_slot,
      'selectedItem',selected_item
    ));

  selected_items := coalesce(st->'selectedItems','[]'::jsonb);
  if selected_item is not null then
    selected_items := selected_items || jsonb_build_array(selected_item);
  end if;

  st := jsonb_set(st,'{stageResults}',stage_results,true);
  st := jsonb_set(st,'{selectedItems}',selected_items,true);
  st := jsonb_set(
    st,'{lastStage}',
    jsonb_build_object(
      'index',stage_index,
      'result',result_name,
      'selectedSlot',selected_slot,
      'selectedItem',selected_item
    ),true
  );
  st := jsonb_set(st,'{currentStage}','null'::jsonb,true);
  st := jsonb_set(st,'{decisionLocks}',jsonb_build_object('player1',false,'player2',false),true);

  completed := stage_index >= 2;

  if completed then
    outcome := jsonb_build_object(
      'type','shared',
      'reason','secret_sequence_complete',
      'selectedItems',selected_items,
      'matchedCount',jsonb_array_length(selected_items),
      'executionConsent',false
    );

    st := jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st := jsonb_set(st,'{outcome}',outcome,true);
    st := jsonb_set(st,'{stageIndex}',to_jsonb(3),true);

    update public.remote_night_game_runtime_v2
    set
      state=st,
      status='completed',
      current_turn=null,
      revision=revision+1,
      completed_at=now()
    where session_id=s.id;
  else
    st := jsonb_set(st,'{phase}',to_jsonb('ready_reveal'::text),true);
    st := jsonb_set(st,'{stageIndex}',to_jsonb(stage_index+1),true);

    update public.remote_night_game_runtime_v2
    set state=st,revision=revision+1
    where session_id=s.id;
  end if;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;


revoke execute on function public.start_locked_remote_secret_sequence_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.get_remote_secret_sequence_assets_v2(uuid) from public;
revoke execute on function public.remote_secret_sequence_lock_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.remote_secret_sequence_reveal_next_v2(uuid,bigint) from public;
revoke execute on function public.remote_secret_sequence_vote_v2(uuid,bigint,text) from public;

grant execute on function public.start_locked_remote_secret_sequence_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.get_remote_secret_sequence_assets_v2(uuid) to authenticated;
grant execute on function public.remote_secret_sequence_lock_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.remote_secret_sequence_reveal_next_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_secret_sequence_vote_v2(uuid,bigint,text) to authenticated;
