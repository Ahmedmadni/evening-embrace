-- R12: Dice Duel / مبارزة النرد on Remote Session V2.
-- A fast competitive push-your-luck game using server-side dice, a growing
-- hazard threshold, a small shield/attack layer, and the R10 outcome contract.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check
    check (proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed','last_card_standing','dice_duel'
    )),
  add constraint remote_night_game_lobby_v2_locked_game_check
    check (locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed','last_card_standing','dice_duel'
    ));

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check
    check (game_id in (
      'board','know_me','truth','dare','positions','commands','mixed','last_card_standing','dice_duel'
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
    'board','know_me','truth','dare','positions','commands','mixed','last_card_standing','dice_duel'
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


create or replace function public.start_locked_remote_dice_duel_v2(
  p_session_id uuid,
  p_expected_session_revision bigint,
  p_target_score integer default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_target_score not in (20,30,40) then raise exception 'invalid target score'; end if;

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
     or l.locked_game <> 'dice_duel'
     or not l.player1_confirmed
     or not l.player2_confirmed
  then
    raise exception 'dice duel not jointly confirmed';
  end if;

  next_state := public.remote_game_init_risk_state_v2()
    || jsonb_build_object(
      'version',1,
      'game','dice_duel',
      'phase','awaiting_roll',
      'targetScore',p_target_score,
      'shieldP1',false,
      'shieldP2',false,
      'rollsThisTurn',0,
      'turnNumber',1,
      'lastRoll',null,
      'lastEvent',null,
      'outcome',null
    );

  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(
    s.id,'dice_duel','active','player1',next_state,0,now(),null
  )
  on conflict(session_id) do update set
    game_id=excluded.game_id,
    status='active',
    current_turn='player1',
    state=excluded.state,
    revision=runtime.revision+1,
    started_at=now(),
    completed_at=null;

  update public.remote_night_sessions_v2
  set
    status='active',
    current_game='dice_duel',
    phase='game_selected',
    revision=revision+1,
    started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;


create or replace function public.remote_dice_duel_roll_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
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
  other_slot text;
  die_roll integer;
  risk_level integer;
  hazard_threshold integer;
  turn_pot integer;
  rolls_this_turn integer;
  my_shield boolean;
  opponent_score integer;
  stolen integer := 0;
  event_name text;
  points_added integer := 0;
  turn_number integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'dice_duel' or r.status <> 'active' then
    raise exception 'dice duel not active';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or r.current_turn <> my_slot then raise exception 'not your turn'; end if;

  st := r.state;
  if st->>'phase' not in ('awaiting_roll','decision') then
    raise exception 'dice duel not accepting a roll';
  end if;

  other_slot := public.remote_v2_other_slot(my_slot);
  risk_level := coalesce((st->>'riskLevel')::integer,0);
  turn_pot := coalesce((st->>'currentPot')::integer,0);
  rolls_this_turn := coalesce((st->>'rollsThisTurn')::integer,0);
  turn_number := coalesce((st->>'turnNumber')::integer,1);
  my_shield := coalesce((st->>case when my_slot='player1' then 'shieldP1' else 'shieldP2' end)::boolean,false);

  die_roll := public.remote_game_rng_int_v2(1,6);
  hazard_threshold := least(3,1+(risk_level/3));

  st := jsonb_set(st,'{lastRoll}',to_jsonb(die_roll),true);

  if die_roll <= hazard_threshold then
    if my_shield then
      if my_slot='player1' then
        st := jsonb_set(st,'{shieldP1}',to_jsonb(false),true);
      else
        st := jsonb_set(st,'{shieldP2}',to_jsonb(false),true);
      end if;

      risk_level := risk_level + 1;
      rolls_this_turn := rolls_this_turn + 1;
      event_name := 'shield_saved';
      st := jsonb_set(st,'{riskLevel}',to_jsonb(risk_level),true);
      st := jsonb_set(st,'{rollsThisTurn}',to_jsonb(rolls_this_turn),true);
      st := jsonb_set(st,'{phase}',to_jsonb('decision'::text),true);
    else
      event_name := 'bust';
      st := jsonb_set(st,'{currentPot}',to_jsonb(0),true);
      st := jsonb_set(st,'{riskLevel}',to_jsonb(0),true);
      st := jsonb_set(st,'{rollsThisTurn}',to_jsonb(0),true);
      st := jsonb_set(st,'{phase}',to_jsonb('awaiting_roll'::text),true);
      st := jsonb_set(st,'{turnNumber}',to_jsonb(turn_number+1),true);
    end if;
  else
    points_added := die_roll;

    if die_roll=5 then
      opponent_score := coalesce((st->>case when other_slot='player1' then 'bankedP1' else 'bankedP2' end)::integer,0);
      stolen := least(2,opponent_score);
      points_added := points_added + stolen;
      if other_slot='player1' then
        st := jsonb_set(st,'{bankedP1}',to_jsonb(opponent_score-stolen),true);
      else
        st := jsonb_set(st,'{bankedP2}',to_jsonb(opponent_score-stolen),true);
      end if;
      event_name := 'attack';
    elsif die_roll=6 then
      points_added := 8;
      if my_slot='player1' then
        st := jsonb_set(st,'{shieldP1}',to_jsonb(true),true);
      else
        st := jsonb_set(st,'{shieldP2}',to_jsonb(true),true);
      end if;
      event_name := 'shield_gained';
    else
      event_name := 'points';
    end if;

    turn_pot := turn_pot + points_added;
    risk_level := risk_level + 1;
    rolls_this_turn := rolls_this_turn + 1;

    st := jsonb_set(st,'{currentPot}',to_jsonb(turn_pot),true);
    st := jsonb_set(st,'{riskLevel}',to_jsonb(risk_level),true);
    st := jsonb_set(st,'{rollsThisTurn}',to_jsonb(rolls_this_turn),true);
    st := jsonb_set(st,'{phase}',to_jsonb('decision'::text),true);
  end if;

  st := jsonb_set(
    st,
    '{lastEvent}',
    jsonb_build_object(
      'type',event_name,
      'slot',my_slot,
      'roll',die_roll,
      'hazardThreshold',hazard_threshold,
      'pointsAdded',points_added,
      'stolen',stolen,
      'potAfter',coalesce((st->>'currentPot')::integer,0)
    ),
    true
  );

  update public.remote_night_game_runtime_v2
  set
    state=st,
    current_turn=case when event_name='bust' then other_slot else my_slot end,
    revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;


create or replace function public.remote_dice_duel_bank_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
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
  other_slot text;
  turn_pot integer;
  banked integer;
  target_score integer;
  turn_number integer;
  outcome jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);

  if r.game_id <> 'dice_duel' or r.status <> 'active' then
    raise exception 'dice duel not active';
  end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or r.current_turn <> my_slot then raise exception 'not your turn'; end if;

  st := r.state;
  if st->>'phase' <> 'decision' then raise exception 'nothing to bank yet'; end if;

  turn_pot := coalesce((st->>'currentPot')::integer,0);
  if turn_pot <= 0 then raise exception 'nothing to bank yet'; end if;

  target_score := coalesce((st->>'targetScore')::integer,30);
  turn_number := coalesce((st->>'turnNumber')::integer,1);
  other_slot := public.remote_v2_other_slot(my_slot);
  banked := coalesce((st->>case when my_slot='player1' then 'bankedP1' else 'bankedP2' end)::integer,0) + turn_pot;

  if my_slot='player1' then
    st := jsonb_set(st,'{bankedP1}',to_jsonb(banked),true);
  else
    st := jsonb_set(st,'{bankedP2}',to_jsonb(banked),true);
  end if;

  st := jsonb_set(st,'{currentPot}',to_jsonb(0),true);
  st := jsonb_set(st,'{riskLevel}',to_jsonb(0),true);
  st := jsonb_set(st,'{rollsThisTurn}',to_jsonb(0),true);
  st := jsonb_set(st,'{phase}',to_jsonb('awaiting_roll'::text),true);
  st := jsonb_set(st,'{turnNumber}',to_jsonb(turn_number+1),true);
  st := jsonb_set(
    st,
    '{lastEvent}',
    jsonb_build_object(
      'type','bank',
      'slot',my_slot,
      'banked',turn_pot,
      'scoreAfter',banked
    ),
    true
  );

  if banked >= target_score then
    st := jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=null
    where session_id=p_session_id;

    outcome := jsonb_build_object(
      'type','competitive',
      'winnerSlot',my_slot,
      'reason','dice_duel_target',
      'targetScore',target_score,
      'scoreP1',coalesce((st->>'bankedP1')::integer,0),
      'scoreP2',coalesce((st->>'bankedP2')::integer,0)
    );

    perform public.remote_game_complete_with_outcome_v2(
      p_session_id,
      p_expected_runtime_revision,
      outcome
    );
  else
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=other_slot,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;


revoke execute on function public.start_locked_remote_dice_duel_v2(uuid,bigint,integer) from public;
revoke execute on function public.remote_dice_duel_roll_v2(uuid,bigint) from public;
revoke execute on function public.remote_dice_duel_bank_v2(uuid,bigint) from public;

grant execute on function public.start_locked_remote_dice_duel_v2(uuid,bigint,integer) to authenticated;
grant execute on function public.remote_dice_duel_roll_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_dice_duel_bank_v2(uuid,bigint) to authenticated;
