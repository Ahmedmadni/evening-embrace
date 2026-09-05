+-- R15: Intimacy Sync / تزامن الحميمية on Remote Session V2.
-- Both partners see the same two mutually eligible options and lock one private
-- choice inside a 15-second server window. Choices reveal only after both lock
-- (or the deadline converts missing choices to Soft Pass). Matches are shared
-- suggestions only and never grant execution consent.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check
    check (proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft','intimacy_sync'
    )),
  add constraint remote_night_game_lobby_v2_locked_game_check
    check (locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft','intimacy_sync'
    ));

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check
    check (game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft','intimacy_sync'
    ));

create table if not exists public.remote_intimacy_sync_pools_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  items jsonb not null check (jsonb_typeof(items)='array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_intimacy_sync_pools_v2 enable row level security;
revoke all on table public.remote_intimacy_sync_pools_v2 from public;
revoke all on table public.remote_intimacy_sync_pools_v2 from anon;
revoke all on table public.remote_intimacy_sync_pools_v2 from authenticated;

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
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if s.id is null then raise exception 'remote night not found'; end if;

  select coalesce(array_agg(value::text),array[]::text[])
  into mutual_ids
  from jsonb_array_elements_text(coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb));

  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids) then
    result := array_append(result,'know_me');
  end if;
  if 'deep_questions'=any(mutual_ids) then result := array_append(result,'truth'); end if;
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
  if cardinality(sequence_kinds) >= 2 then result := array_append(result,'secret_sequence'); end if;
  if cardinality(sequence_kinds) >= 1 then
    result := array_append(result,'midnight_draft');
    result := array_append(result,'intimacy_sync');
  end if;

  return result;
end;
$$;

revoke execute on function public.remote_game_lobby_allowed_ids_v2(uuid) from public;

create or replace function public.propose_remote_game_v2(p_session_id uuid,p_game_id text)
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
    'last_card_standing','dice_duel','secret_sequence','midnight_draft','intimacy_sync'
  ) then raise exception 'invalid game'; end if;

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
    s.id,p_game_id,auth.uid(),1,my_slot='player1',my_slot='player2',null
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

-- R13-R15 own their semantic validation and cannot use the generic secret RPCs.
create or replace function public.remote_game_secret_choice_submit_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice_key text,p_payload jsonb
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
  then raise exception 'invalid secret choice key'; end if;
  if p_payload is null or jsonb_typeof(p_payload)='null' then
    raise exception 'secret choice payload required';
  end if;
  if octet_length(p_payload::text) > 4096 then raise exception 'secret choice payload too large'; end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync') then
    raise exception 'use specialized game rpc';
  end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(s.id,r.game_id,p_choice_key,my_slot,auth.uid(),p_payload,now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'secret choice already locked'; end if;

  update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=s.id;
  return public.remote_game_secret_choice_status_v2(s.id,p_choice_key);
end;
$$;

create or replace function public.remote_game_secret_choice_reveal_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice_key text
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
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync') then
    raise exception 'use specialized game rpc';
  end if;

  select count(*) into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  if row_count <> 2 then raise exception 'both players must lock before reveal'; end if;

  select payload into p1 from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id
    and choice_key=p_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id
    and choice_key=p_choice_key and owner_slot='player2';
  if p1 is null or p2 is null then raise exception 'both players must lock before reveal'; end if;

  update public.remote_night_game_secret_choices_v2 set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=p_session_id;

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

create or replace function public.remote_intimacy_sync_resolve_round_v2(
  p_session_id uuid,p_state jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  round_index integer := coalesce((p_state->>'roundIndex')::integer,0);
  v_choice_key text;
  p1_choice text;
  p2_choice text;
  matched boolean;
  matched_item jsonb := null;
  matched_items jsonb;
  matches integer;
  points integer;
  result jsonb;
  st jsonb := p_state;
  outcome jsonb;
begin
  v_choice_key := format('intimacy_sync:choice:%s',round_index);

  select payload->>'choice' into p1_choice
  from public.remote_night_game_secret_choices_v2 c
  where session_id=p_session_id and game_id='intimacy_sync'
    and c.choice_key=v_choice_key and owner_slot='player1';
  select payload->>'choice' into p2_choice
  from public.remote_night_game_secret_choices_v2 c
  where session_id=p_session_id and game_id='intimacy_sync'
    and c.choice_key=v_choice_key and owner_slot='player2';

  if p1_choice is null or p2_choice is null then
    raise exception 'both players must lock before reveal';
  end if;
  if p1_choice not in ('option_a','option_b','soft_pass')
     or p2_choice not in ('option_a','option_b','soft_pass') then
    raise exception 'invalid intimacy sync choice';
  end if;

  matched := p1_choice=p2_choice and p1_choice <> 'soft_pass';
  if matched then
    matched_item := case when p1_choice='option_a'
      then st #> '{options,0}' else st #> '{options,1}' end;
  end if;

  matches := coalesce((st->>'matches')::integer,0) + case when matched then 1 else 0 end;
  points := coalesce((st->>'syncPoints')::integer,0) + case when matched then 20 else 0 end;
  matched_items := coalesce(st->'matchedItems','[]'::jsonb);
  if matched_item is not null then matched_items := matched_items || jsonb_build_array(matched_item); end if;

  result := jsonb_build_object(
    'index',round_index,
    'player1Choice',p1_choice,'player2Choice',p2_choice,
    'matched',matched,'matchedItem',matched_item,
    'softPassed',(p1_choice='soft_pass' or p2_choice='soft_pass'),
    'pointsAwarded',case when matched then 20 else 0 end,
    'executionConsent',false
  );

  update public.remote_night_game_secret_choices_v2
  set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id and game_id='intimacy_sync' and choice_key=v_choice_key;

  st := jsonb_set(st,'{lastRound}',result,true);
  st := jsonb_set(st,'{matches}',to_jsonb(matches),true);
  st := jsonb_set(st,'{syncPoints}',to_jsonb(points),true);
  st := jsonb_set(st,'{matchedItems}',matched_items,true);
  st := jsonb_set(st,'{choiceLocks}',jsonb_build_object('player1',true,'player2',true),true);

  if round_index >= 4 then
    outcome := jsonb_build_object(
      'type','shared','reason','intimacy_sync_complete',
      'matches',matches,'syncPoints',points,'matchedItems',matched_items,
      'executionConsent',false
    );
    st := jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st := jsonb_set(st,'{outcome}',outcome,true);
    st := jsonb_set(st,'{roundIndex}',to_jsonb(5),true);
  else
    st := jsonb_set(st,'{phase}',to_jsonb('revealed'::text),true);
  end if;

  return st;
end;
$$;

revoke execute on function public.remote_intimacy_sync_resolve_round_v2(uuid,jsonb) from public;
revoke execute on function public.remote_intimacy_sync_resolve_round_v2(uuid,jsonb) from authenticated;

create or replace function public.start_locked_remote_intimacy_sync_v2(
  p_session_id uuid,p_expected_session_revision bigint,p_active_position_ids jsonb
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
  candidates jsonb := '[]'::jsonb;
  options jsonb;
  used_keys jsonb;
  started timestamptz := clock_timestamp();
  next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision <> p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase <> 'game_selected' then raise exception 'game is not jointly confirmed'; end if;

  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game <> 'intimacy_sync'
     or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'intimacy sync not jointly confirmed'; end if;

  allowed_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(allowed_kinds) < 1 then raise exception 'intimacy sync has no mutual assets'; end if;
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
      select 1 from jsonb_array_elements(p_active_position_ids) e
      where jsonb_typeof(e.value) <> 'number' or (e.value::text)::integer <= 0
    ) then raise exception 'invalid position pool'; end if;
    select coalesce(jsonb_agg(to_jsonb(id) order by id),'[]'::jsonb)
    into normalized_positions
    from (
      select distinct (e.value::text)::integer id
      from jsonb_array_elements(p_active_position_ids) e
    ) q;
    select candidates || coalesce(jsonb_agg(jsonb_build_object('kind','position','id',x.value)),'[]'::jsonb)
    into candidates from jsonb_array_elements(normalized_positions) x;
  end if;

  if 'dare'=any(allowed_kinds) then
    select candidates || coalesce(jsonb_agg(jsonb_build_object('kind','dare','id',d.id)),'[]'::jsonb)
    into candidates
    from (values
      ('dare_r1'),('dare_r2'),('dare_r3'),('dare_r4'),('dare_r5'),
      ('dare_r6'),('dare_r7'),('dare_r8'),('dare_r9'),('dare_r10'),
      ('dare_r11'),('dare_r12'),('dare_r13'),('dare_r14'),('dare_r15'),
      ('dare_h1'),('dare_h2'),('dare_h3'),('dare_h4'),('dare_h5'),
      ('dare_h6'),('dare_h7'),('dare_h8'),('dare_h9'),('dare_h10'),
      ('dare_h11'),('dare_h12'),('dare_h13'),('dare_h14'),('dare_h15'),
      ('dare_a1'),('dare_a2'),('dare_a3'),('dare_a4'),('dare_a5'),
      ('dare_a6'),('dare_a7'),('dare_a8'),('dare_a9'),('dare_a10'),
      ('dare_a11'),('dare_a12'),('dare_a13'),('dare_a14'),('dare_a15'),
      ('dare_c1'),('dare_c2'),('dare_c3')
    ) d(id)
    where public.remote_secret_sequence_dare_allowed_v2(d.id,effective_level,mutual_ids);
  end if;

  if 'command'=any(allowed_kinds) then
    select candidates || coalesce(jsonb_agg(jsonb_build_object(
      'kind','command','id',c.id,'text',c.text_snapshot,'intensity',c.intensity,
      'ownerSlot',case when c.owner_user_id=s.player1_id then 'player1' else 'player2' end
    )),'[]'::jsonb)
    into candidates
    from public.remote_night_command_snapshots c
    where c.session_id=s.id
      and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(
        effective_level,public.remote_secret_sequence_command_intensity_v2(c.intensity)
      );
  end if;

  if jsonb_array_length(candidates) < 2 then raise exception 'intimacy sync needs two eligible items'; end if;
  select jsonb_agg(item) into options
  from (select value item from jsonb_array_elements(candidates) order by random() limit 2) picked;
  select jsonb_agg(to_jsonb((value->>'kind') || ':' || (value->>'id'))) into used_keys
  from jsonb_array_elements(options);

  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='intimacy_sync';

  insert into public.remote_intimacy_sync_pools_v2 as pool(session_id,items,created_at,updated_at)
  values(s.id,candidates,now(),now())
  on conflict(session_id) do update
  set items=excluded.items,updated_at=now();

  next_state := jsonb_build_object(
    'version',1,'game','intimacy_sync','phase','choosing',
    'roundIndex',0,'totalRounds',5,
    'allowedKinds',to_jsonb(allowed_kinds),'effectiveLevel',effective_level,
    'options',options,'usedKeys',coalesce(used_keys,'[]'::jsonb),
    'roundStartedAt',started,'roundDeadline',started + interval '15 seconds',
    'choiceLocks',jsonb_build_object('player1',false,'player2',false),
    'lastRound',null,'matches',0,'syncPoints',0,
    'matchedItems','[]'::jsonb,'outcome',null,'executionConsent',false
  );

  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(s.id,'intimacy_sync','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set
    game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;

  update public.remote_night_sessions_v2
  set status='active',current_game='intimacy_sync',phase='game_selected',
      revision=revision+1,started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_intimacy_sync_assets_v2(p_session_id uuid)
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
  other_slot text;
  round_index integer;
  v_choice_key text;
  my_locked boolean := false;
  partner_locked boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;

  select * into r from public.remote_night_game_runtime_v2
  where session_id=s.id and game_id='intimacy_sync';
  if r.session_id is null then raise exception 'intimacy sync not active'; end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  other_slot := public.remote_v2_other_slot(my_slot);
  round_index := least(coalesce((r.state->>'roundIndex')::integer,0),4);
  v_choice_key := format('intimacy_sync:choice:%s',round_index);

  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=other_slot),false)
  into my_locked,partner_locked
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='intimacy_sync' and choice_key=v_choice_key;

  return jsonb_build_object(
    'sessionId',s.id,'mySlot',my_slot,'phase',r.state->>'phase',
    'roundIndex',round_index,'myChoiceLocked',my_locked,
    'partnerChoiceLocked',partner_locked,'bothChoicesLocked',my_locked and partner_locked
  );
end;
$$;

create or replace function public.remote_intimacy_sync_choose_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice text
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
  round_index integer;
  v_choice_key text;
  effective_choice text := p_choice;
  row_count integer;
  st jsonb;
begin
  if p_choice not in ('option_a','option_b','soft_pass') then
    raise exception 'invalid intimacy sync choice';
  end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'intimacy_sync' or r.status <> 'active' then
    raise exception 'intimacy sync not active';
  end if;
  if r.state->>'phase' <> 'choosing' then raise exception 'intimacy sync is not accepting choices'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  if round_index not between 0 and 4 then raise exception 'intimacy sync already complete'; end if;
  if clock_timestamp() >= (r.state->>'roundDeadline')::timestamptz then
    effective_choice := 'soft_pass';
  end if;
  v_choice_key := format('intimacy_sync:choice:%s',round_index);

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,'intimacy_sync',v_choice_key,my_slot,auth.uid(),
    jsonb_build_object('choice',effective_choice),now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'intimacy sync choice already locked'; end if;

  st := jsonb_set(r.state,array['choiceLocks',my_slot],'true'::jsonb,true);
  select count(*) into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='intimacy_sync' and choice_key=v_choice_key;

  if row_count = 2 then st := public.remote_intimacy_sync_resolve_round_v2(s.id,st); end if;

  update public.remote_night_game_runtime_v2
  set state=st,
      status=case when st->>'phase'='complete' then 'completed' else 'active' end,
      current_turn=null,revision=revision+1,
      completed_at=case when st->>'phase'='complete' then now() else null end
  where session_id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_intimacy_sync_timeout_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  round_index integer;
  v_choice_key text;
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'intimacy_sync' or r.status <> 'active' then
    raise exception 'intimacy sync not active';
  end if;
  if r.state->>'phase' <> 'choosing' then raise exception 'intimacy sync is not accepting choices'; end if;
  if clock_timestamp() < (r.state->>'roundDeadline')::timestamptz then
    raise exception 'intimacy sync deadline not reached';
  end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if public.remote_v2_slot_for_user(s,auth.uid()) is null then raise exception 'not a participant'; end if;

  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  v_choice_key := format('intimacy_sync:choice:%s',round_index);

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values
    (s.id,'intimacy_sync',v_choice_key,'player1',s.player1_id,jsonb_build_object('choice','soft_pass'),now(),null),
    (s.id,'intimacy_sync',v_choice_key,'player2',s.player2_id,jsonb_build_object('choice','soft_pass'),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;

  st := jsonb_set(r.state,'{choiceLocks}',jsonb_build_object('player1',true,'player2',true),true);
  st := public.remote_intimacy_sync_resolve_round_v2(s.id,st);

  update public.remote_night_game_runtime_v2
  set state=st,
      status=case when st->>'phase'='complete' then 'completed' else 'active' end,
      current_turn=null,revision=revision+1,
      completed_at=case when st->>'phase'='complete' then now() else null end
  where session_id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_intimacy_sync_advance_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  round_index integer;
  candidates jsonb;
  available jsonb;
  options jsonb;
  used_keys jsonb;
  next_keys jsonb;
  started timestamptz := clock_timestamp();
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'intimacy_sync' or r.status <> 'active' then
    raise exception 'intimacy sync not active';
  end if;
  if r.state->>'phase' <> 'revealed' then raise exception 'intimacy sync round is not revealed'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if public.remote_v2_slot_for_user(s,auth.uid()) is null then raise exception 'not a participant'; end if;

  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  if round_index not between 0 and 3 then raise exception 'intimacy sync already complete'; end if;

  select items into candidates
  from public.remote_intimacy_sync_pools_v2
  where session_id=s.id;
  if candidates is null or jsonb_array_length(candidates) < 2 then
    raise exception 'intimacy sync pool missing';
  end if;

  used_keys := coalesce(r.state->'usedKeys','[]'::jsonb);
  select coalesce(jsonb_agg(value),'[]'::jsonb) into available
  from jsonb_array_elements(candidates)
  where not (used_keys ? ((value->>'kind') || ':' || (value->>'id')));
  if jsonb_array_length(available) < 2 then available := candidates; end if;

  select jsonb_agg(item) into options
  from (select value item from jsonb_array_elements(available) order by random() limit 2) picked;
  select jsonb_agg(to_jsonb((value->>'kind') || ':' || (value->>'id'))) into next_keys
  from jsonb_array_elements(options);

  st := r.state;
  st := jsonb_set(st,'{phase}',to_jsonb('choosing'::text),true);
  st := jsonb_set(st,'{roundIndex}',to_jsonb(round_index+1),true);
  st := jsonb_set(st,'{options}',options,true);
  st := jsonb_set(st,'{usedKeys}',used_keys || coalesce(next_keys,'[]'::jsonb),true);
  st := jsonb_set(st,'{roundStartedAt}',to_jsonb(started),true);
  st := jsonb_set(st,'{roundDeadline}',to_jsonb(started + interval '15 seconds'),true);
  st := jsonb_set(st,'{choiceLocks}',jsonb_build_object('player1',false,'player2',false),true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1 where session_id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_intimacy_sync_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.get_remote_intimacy_sync_assets_v2(uuid) from public;
revoke execute on function public.remote_intimacy_sync_choose_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_intimacy_sync_timeout_v2(uuid,bigint) from public;
revoke execute on function public.remote_intimacy_sync_advance_v2(uuid,bigint) from public;

grant execute on function public.start_locked_remote_intimacy_sync_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.get_remote_intimacy_sync_assets_v2(uuid) to authenticated;
grant execute on function public.remote_intimacy_sync_choose_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_intimacy_sync_timeout_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_intimacy_sync_advance_v2(uuid,bigint) to authenticated;
