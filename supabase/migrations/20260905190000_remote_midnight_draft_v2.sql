-- R14: Midnight Draft / مسودة منتصف الليل on Remote Session V2.
-- Each player receives a private three-item pack. Picks remain secret until both
-- players lock, then only the two picks are revealed and every unpicked item is
-- passed to the other player. Three rounds produce suggestions, never consent.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check
    check (proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft'
    )),
  add constraint remote_night_game_lobby_v2_locked_game_check
    check (locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft'
    ));

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check
    check (game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft'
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
  if cardinality(sequence_kinds) >= 1 then result := array_append(result,'midnight_draft'); end if;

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
    'last_card_standing','dice_duel','secret_sequence','midnight_draft'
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

-- R13 and R14 own their semantic validation and must not use generic secret RPCs.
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
  if r.game_id in ('secret_sequence','midnight_draft') then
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
  if r.game_id in ('secret_sequence','midnight_draft') then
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

create or replace function public.start_locked_remote_midnight_draft_v2(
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
  deal jsonb;
  pack1 jsonb;
  pack2 jsonb;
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
  if l.session_id is null or l.locked_game <> 'midnight_draft'
     or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'midnight draft not jointly confirmed'; end if;

  allowed_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(allowed_kinds) < 1 then raise exception 'midnight draft has no mutual assets'; end if;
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

  if jsonb_array_length(candidates) < 6 then raise exception 'midnight draft needs six eligible items'; end if;
  select jsonb_agg(item) into deal
  from (
    select value item from jsonb_array_elements(candidates) order by random() limit 6
  ) picked;

  select coalesce(jsonb_agg(value order by ord),'[]'::jsonb) into pack1
  from jsonb_array_elements(deal) with ordinality x(value,ord) where ord between 1 and 3;
  select coalesce(jsonb_agg(value order by ord),'[]'::jsonb) into pack2
  from jsonb_array_elements(deal) with ordinality x(value,ord) where ord between 4 and 6;

  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft';

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values
    (s.id,'midnight_draft','midnight_draft:pack:0','player1',s.player1_id,
      jsonb_build_object('items',pack1),now(),null),
    (s.id,'midnight_draft','midnight_draft:pack:0','player2',s.player2_id,
      jsonb_build_object('items',pack2),now(),null);

  next_state := jsonb_build_object(
    'version',1,'game','midnight_draft','phase','drafting','roundIndex',0,
    'allowedKinds',to_jsonb(allowed_kinds),'effectiveLevel',effective_level,
    'mutualIds',mutual_ids,'activePositionIds',normalized_positions,
    'choiceLocks',jsonb_build_object('player1',false,'player2',false),
    'lastRound',null,'draftedItems','[]'::jsonb,'outcome',null
  );

  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(s.id,'midnight_draft','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set
    game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;

  update public.remote_night_sessions_v2
  set status='active',current_game='midnight_draft',phase='game_selected',
      revision=revision+1,started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_midnight_draft_assets_v2(p_session_id uuid)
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
  pack_key text;
  pick_key text;
  my_pack jsonb := '[]'::jsonb;
  my_locked boolean := false;
  partner_locked boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;

  select * into r from public.remote_night_game_runtime_v2
  where session_id=s.id and game_id='midnight_draft';
  if r.session_id is null then raise exception 'midnight draft not active'; end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  other_slot := public.remote_v2_other_slot(my_slot);
  round_index := least(coalesce((r.state->>'roundIndex')::integer,0),2);
  pack_key := format('midnight_draft:pack:%s',round_index);
  pick_key := format('midnight_draft:pick:%s',round_index);

  select coalesce(payload->'items','[]'::jsonb) into my_pack
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft'
    and choice_key=pack_key and owner_slot=my_slot;

  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=other_slot),false)
  into my_locked,partner_locked
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft' and choice_key=pick_key;

  return jsonb_build_object(
    'sessionId',s.id,'mySlot',my_slot,'phase',r.state->>'phase',
    'roundIndex',round_index,'myPack',coalesce(my_pack,'[]'::jsonb),
    'myPickLocked',my_locked,'partnerPickLocked',partner_locked,
    'bothPicksLocked',my_locked and partner_locked
  );
end;
$$;

create or replace function public.remote_midnight_draft_pick_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_item_key text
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
  pack_key text;
  pick_key text;
  my_pack jsonb;
  chosen jsonb := null;
  row_count integer;
  p1_pack jsonb;
  p2_pack jsonb;
  p1_payload jsonb;
  p2_payload jsonb;
  p1_item jsonb;
  p2_item jsonb;
  next_pack1 jsonb;
  next_pack2 jsonb;
  drafted jsonb;
  round_result jsonb;
  st jsonb;
  outcome jsonb;
begin
  if p_item_key is null or char_length(p_item_key) not between 1 and 80 then
    raise exception 'invalid midnight draft choice';
  end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'midnight_draft' or r.status <> 'active' then
    raise exception 'midnight draft not active';
  end if;
  if r.state->>'phase' <> 'drafting' then raise exception 'midnight draft is not accepting picks'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  if round_index not between 0 and 2 then raise exception 'midnight draft already complete'; end if;
  pack_key := format('midnight_draft:pack:%s',round_index);
  pick_key := format('midnight_draft:pick:%s',round_index);

  select coalesce(payload->'items','[]'::jsonb) into my_pack
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft'
    and choice_key=pack_key and owner_slot=my_slot;
  if my_pack is null then raise exception 'midnight draft pack missing'; end if;

  if p_item_key <> 'skip' then
    select value into chosen from jsonb_array_elements(my_pack)
    where (value->>'kind') || ':' || (value->>'id') = p_item_key limit 1;
    if chosen is null then raise exception 'item is not in your current pack'; end if;
  end if;

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,'midnight_draft',pick_key,my_slot,auth.uid(),
    case when chosen is null then jsonb_build_object('skip',true)
         else jsonb_build_object('item',chosen) end,
    now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'midnight draft pick already locked'; end if;

  st := jsonb_set(r.state,array['choiceLocks',my_slot],'true'::jsonb,true);
  select count(*) into row_count from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft' and choice_key=pick_key;

  if row_count < 2 then
    update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;

  select payload into p1_payload from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft' and choice_key=pick_key and owner_slot='player1';
  select payload into p2_payload from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft' and choice_key=pick_key and owner_slot='player2';
  p1_item := p1_payload->'item';
  p2_item := p2_payload->'item';

  select payload->'items' into p1_pack from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft' and choice_key=pack_key and owner_slot='player1';
  select payload->'items' into p2_pack from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='midnight_draft' and choice_key=pack_key and owner_slot='player2';

  update public.remote_night_game_secret_choices_v2 set revealed_at=coalesce(revealed_at,now())
  where session_id=s.id and game_id='midnight_draft' and choice_key=pick_key;

  drafted := coalesce(st->'draftedItems','[]'::jsonb);
  if p1_item is not null then
    drafted := drafted || jsonb_build_array(jsonb_build_object('slot','player1','item',p1_item));
  end if;
  if p2_item is not null then
    drafted := drafted || jsonb_build_array(jsonb_build_object('slot','player2','item',p2_item));
  end if;

  round_result := jsonb_build_object(
    'index',round_index,'player1',p1_item,'player2',p2_item,
    'player1Skipped',coalesce((p1_payload->>'skip')::boolean,false),
    'player2Skipped',coalesce((p2_payload->>'skip')::boolean,false)
  );
  st := jsonb_set(st,'{draftedItems}',drafted,true);
  st := jsonb_set(st,'{lastRound}',round_result,true);
  st := jsonb_set(st,'{choiceLocks}',jsonb_build_object('player1',false,'player2',false),true);

  if round_index >= 2 then
    outcome := jsonb_build_object(
      'type','shared','reason','midnight_draft_complete',
      'draftedItems',drafted,'executionConsent',false
    );
    st := jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st := jsonb_set(st,'{outcome}',outcome,true);
    st := jsonb_set(st,'{roundIndex}',to_jsonb(3),true);
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',current_turn=null,revision=revision+1,completed_at=now()
    where session_id=s.id;
  else
    select coalesce(jsonb_agg(value),'[]'::jsonb) into next_pack1
    from jsonb_array_elements(p2_pack)
    where p2_item is null or value <> p2_item;
    select coalesce(jsonb_agg(value),'[]'::jsonb) into next_pack2
    from jsonb_array_elements(p1_pack)
    where p1_item is null or value <> p1_item;

    insert into public.remote_night_game_secret_choices_v2(
      session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
    ) values
      (s.id,'midnight_draft',format('midnight_draft:pack:%s',round_index+1),
       'player1',s.player1_id,jsonb_build_object('items',next_pack1),now(),null),
      (s.id,'midnight_draft',format('midnight_draft:pack:%s',round_index+1),
       'player2',s.player2_id,jsonb_build_object('items',next_pack2),now(),null);

    st := jsonb_set(st,'{roundIndex}',to_jsonb(round_index+1),true);
    update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
  end if;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_midnight_draft_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.get_remote_midnight_draft_assets_v2(uuid) from public;
revoke execute on function public.remote_midnight_draft_pick_v2(uuid,bigint,text) from public;

grant execute on function public.start_locked_remote_midnight_draft_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.get_remote_midnight_draft_assets_v2(uuid) to authenticated;
grant execute on function public.remote_midnight_draft_pick_v2(uuid,bigint,text) to authenticated;
