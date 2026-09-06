-- R17: The Deal / الصفقة on Remote Session V2.
-- Prerequisite: apply the R13-R16 Remote Session V2 migrations first.
-- Two private five-card collections negotiate for five rounds. During a
-- round, only the offered values are public. Full card identities reveal at
-- completion. A swap requires two Accept decisions; Change is available once
-- per round and Soft Pass never carries a penalty. Results are suggestions.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal'
    )
  );

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check check (
    game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal'
    )
  );

create table if not exists public.remote_the_deal_hands_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  player1_hand jsonb not null check (jsonb_typeof(player1_hand)='array'),
  player2_hand jsonb not null check (jsonb_typeof(player2_hand)='array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_the_deal_hands_v2 enable row level security;
revoke all on table public.remote_the_deal_hands_v2 from public;
revoke all on table public.remote_the_deal_hands_v2 from anon;
revoke all on table public.remote_the_deal_hands_v2 from authenticated;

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
  eligible_command_count integer := 0;
begin
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if s.id is null then raise exception 'remote night not found'; end if;

  select coalesce(array_agg(value::text),array[]::text[]) into mutual_ids
  from jsonb_array_elements_text(coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb));

  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids) then result := array_append(result,'know_me'); end if;
  if 'deep_questions'=any(mutual_ids) then result := array_append(result,'truth'); end if;
  if 'light_dares'=any(mutual_ids) or 'bold_dares'=any(mutual_ids) then result := array_append(result,'dare'); end if;
  if 'private_rewards'=any(mutual_ids) then
    result := array_append(result,'positions');
    result := array_append(result,'last_card_standing');
  end if;
  if 'winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids) then result := array_append(result,'commands'); end if;
  if 'private_rewards'=any(mutual_ids) and ('winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids)) then result := array_append(result,'mixed'); end if;

  sequence_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(sequence_kinds) >= 2 then result := array_append(result,'secret_sequence'); end if;
  if cardinality(sequence_kinds) >= 1 then
    result := array_append(result,'midnight_draft');
    result := array_append(result,'intimacy_sync');
    result := array_append(result,'secret_auction');
  end if;
  if 'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds) then
    result := array_append(result,'the_deal');
  elsif 'command'=any(sequence_kinds) then
    select count(*) into eligible_command_count
    from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(
        coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic'),
        public.remote_secret_sequence_command_intensity_v2(c.intensity)
      );
    if eligible_command_count >= 10 then result := array_append(result,'the_deal'); end if;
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
    'last_card_standing','dice_duel','secret_sequence','midnight_draft',
    'intimacy_sync','secret_auction','the_deal'
  ) then raise exception 'invalid game'; end if;

  s := public.assert_remote_game_lobby_ready_v2(p_session_id);
  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);
  if not (p_game_id=any(allowed_ids)) then raise exception 'game not allowed by mutual preferences'; end if;
  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;

  insert into public.remote_night_game_lobby_v2 as lobby(
    session_id,proposed_game,proposed_by,proposal_version,
    player1_confirmed,player2_confirmed,locked_game
  ) values(s.id,p_game_id,auth.uid(),1,my_slot='player1',my_slot='player2',null)
  on conflict(session_id) do update set
    proposed_game=excluded.proposed_game,proposed_by=excluded.proposed_by,
    proposal_version=lobby.proposal_version+1,
    player1_confirmed=(my_slot='player1'),player2_confirmed=(my_slot='player2'),locked_game=null;

  perform public.sync_remote_game_lobby_v2(s.id);
  return public.get_remote_game_lobby_v2(s.id);
end;
$$;

revoke execute on function public.propose_remote_game_v2(uuid,text) from public;
grant execute on function public.propose_remote_game_v2(uuid,text) to authenticated;

-- R13-R17 use dedicated semantic validators and cannot use generic secret RPCs.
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
  if p_choice_key is null or char_length(p_choice_key) not between 1 and 64
     or p_choice_key !~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$' then raise exception 'invalid secret choice key'; end if;
  if p_payload is null or jsonb_typeof(p_payload)='null' then raise exception 'secret choice payload required'; end if;
  if octet_length(p_payload::text) > 4096 then raise exception 'secret choice payload too large'; end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal') then raise exception 'use specialized game rpc'; end if;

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
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal') then raise exception 'use specialized game rpc'; end if;

  select count(*) into row_count from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  if row_count <> 2 then raise exception 'both players must lock before reveal'; end if;
  select payload into p1 from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key and owner_slot='player2';
  if p1 is null or p2 is null then raise exception 'both players must lock before reveal'; end if;
  update public.remote_night_game_secret_choices_v2 set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=p_session_id;
  return jsonb_build_object('choiceKey',p_choice_key,'gameId',r.game_id,'player1',p1,'player2',p2,'revealed',true);
end;
$$;

revoke execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) from public;
revoke execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) from public;
grant execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) to authenticated;
grant execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) to authenticated;

create or replace function public.remote_the_deal_score_v2(p_hand jsonb)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  base_score integer := 0;
  kind_count integer := 0;
  bonus integer := 0;
begin
  if p_hand is null or jsonb_typeof(p_hand) <> 'array' then raise exception 'invalid deal hand'; end if;
  select coalesce(sum((value->>'value')::integer),0),count(distinct value->>'kind')
  into base_score,kind_count from jsonb_array_elements(p_hand);
  if kind_count >= 3 then bonus := 15; end if;
  return jsonb_build_object('base',base_score,'diversityBonus',bonus,'total',base_score+bonus,'kindCount',kind_count);
end;
$$;

revoke execute on function public.remote_the_deal_score_v2(jsonb) from public;
revoke execute on function public.remote_the_deal_score_v2(jsonb) from authenticated;

create or replace function public.start_locked_remote_the_deal_v2(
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
  candidates jsonb := '[]'::jsonb;
  dealt jsonb;
  hand1 jsonb;
  hand2 jsonb;
  next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision <> p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase <> 'game_selected' then raise exception 'game is not jointly confirmed'; end if;

  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game <> 'the_deal' or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'the deal not jointly confirmed'; end if;

  allowed_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if not (allowed_kinds && array['position','dare','command']::text[])
  then raise exception 'the deal has no mutual assets'; end if;
  effective_level := coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic');
  mutual_ids := coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb);
  if effective_level not in ('romantic','hot','after_hours') then raise exception 'invalid effective level'; end if;

  if 'position'=any(allowed_kinds) then
    if p_active_position_ids is null or jsonb_typeof(p_active_position_ids) <> 'array' then raise exception 'active position pool required'; end if;
    if exists (select 1 from jsonb_array_elements(p_active_position_ids) e where jsonb_typeof(e.value) <> 'number' or (e.value::text)::integer <= 0)
    then raise exception 'invalid position pool'; end if;
    select candidates || coalesce(jsonb_agg(jsonb_build_object('kind','position','id',id,'value',20)),'[]'::jsonb)
    into candidates from (select distinct (e.value::text)::integer id from jsonb_array_elements(p_active_position_ids) e) q;
  end if;

  if 'dare'=any(allowed_kinds) then
    select candidates || coalesce(jsonb_agg(jsonb_build_object(
      'kind','dare','id',d.id,'value',case when d.id like 'dare_r%' then 10 when d.id like 'dare_h%' then 20 else 30 end
    )),'[]'::jsonb) into candidates
    from (values
      ('dare_r1'),('dare_r2'),('dare_r3'),('dare_r4'),('dare_r5'),('dare_r6'),('dare_r7'),('dare_r8'),('dare_r9'),('dare_r10'),('dare_r11'),('dare_r12'),('dare_r13'),('dare_r14'),('dare_r15'),
      ('dare_h1'),('dare_h2'),('dare_h3'),('dare_h4'),('dare_h5'),('dare_h6'),('dare_h7'),('dare_h8'),('dare_h9'),('dare_h10'),('dare_h11'),('dare_h12'),('dare_h13'),('dare_h14'),('dare_h15'),
      ('dare_a1'),('dare_a2'),('dare_a3'),('dare_a4'),('dare_a5'),('dare_a6'),('dare_a7'),('dare_a8'),('dare_a9'),('dare_a10'),('dare_a11'),('dare_a12'),('dare_a13'),('dare_a14'),('dare_a15'),
      ('dare_c1'),('dare_c2'),('dare_c3')
    ) d(id) where public.remote_secret_sequence_dare_allowed_v2(d.id,effective_level,mutual_ids);
  end if;

  if 'command'=any(allowed_kinds) then
    select candidates || coalesce(jsonb_agg(jsonb_build_object(
      'kind','command','id',c.id,'text',c.text_snapshot,'intensity',c.intensity,
      'ownerSlot',case when c.owner_user_id=s.player1_id then 'player1' else 'player2' end,
      'value',case c.intensity when 'romantic' then 10 when 'bold' then 20 else 30 end
    )),'[]'::jsonb) into candidates
    from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(effective_level,public.remote_secret_sequence_command_intensity_v2(c.intensity));
  end if;

  if jsonb_array_length(candidates) < 10 then raise exception 'the deal needs ten eligible items'; end if;
  select jsonb_agg(item) into dealt from (select value item from jsonb_array_elements(candidates) order by random() limit 10) picked;
  select jsonb_agg(d.value order by d.ord) into hand1
  from jsonb_array_elements(dealt) with ordinality as d(value,ord) where d.ord <= 5;
  select jsonb_agg(d.value order by d.ord) into hand2
  from jsonb_array_elements(dealt) with ordinality as d(value,ord) where d.ord > 5;

  delete from public.remote_night_game_secret_choices_v2 where session_id=s.id and game_id='the_deal';
  insert into public.remote_the_deal_hands_v2 as hands(session_id,player1_hand,player2_hand,created_at,updated_at)
  values(s.id,hand1,hand2,now(),now())
  on conflict(session_id) do update set player1_hand=excluded.player1_hand,player2_hand=excluded.player2_hand,updated_at=now();

  next_state := jsonb_build_object(
    'version',1,'game','the_deal','phase','offering','roundIndex',0,'totalRounds',5,
    'offerLocks',jsonb_build_object('player1',false,'player2',false),
    'decisionLocks',jsonb_build_object('player1',false,'player2',false),
    'offerValues',null,'changeUsed',false,'lastRound',null,'outcome',null,'executionConsent',false
  );
  insert into public.remote_night_game_runtime_v2 as runtime(session_id,game_id,status,current_turn,state,revision,started_at,completed_at)
  values(s.id,'the_deal','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set status='active',current_game='the_deal',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_the_deal_assets_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  h public.remote_the_deal_hands_v2;
  my_slot text;
  other_slot text;
  round_index integer;
  offer_key text;
  decision_key text;
  my_offer_locked boolean := false;
  partner_offer_locked boolean := false;
  my_decision_locked boolean := false;
  partner_decision_locked boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2 where session_id=s.id and game_id='the_deal';
  if r.session_id is null then raise exception 'the deal not active'; end if;
  select * into h from public.remote_the_deal_hands_v2 where session_id=s.id;
  if h.session_id is null then raise exception 'the deal hands missing'; end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  other_slot := public.remote_v2_other_slot(my_slot);
  round_index := least(coalesce((r.state->>'roundIndex')::integer,0),4);
  offer_key := format('the_deal:offer:%s',round_index);
  decision_key := format('the_deal:decision:%s',round_index);
  select coalesce(bool_or(owner_slot=my_slot),false),coalesce(bool_or(owner_slot=other_slot),false)
  into my_offer_locked,partner_offer_locked from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=offer_key;
  select coalesce(bool_or(owner_slot=my_slot),false),coalesce(bool_or(owner_slot=other_slot),false)
  into my_decision_locked,partner_decision_locked from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=decision_key;

  return jsonb_build_object(
    'sessionId',s.id,'mySlot',my_slot,'phase',r.state->>'phase','roundIndex',round_index,
    'myHand',case when my_slot='player1' then h.player1_hand else h.player2_hand end,
    'myOfferLocked',my_offer_locked,'partnerOfferLocked',partner_offer_locked,
    'myDecisionLocked',my_decision_locked,'partnerDecisionLocked',partner_decision_locked
  );
end;
$$;

create or replace function public.remote_the_deal_offer_v2(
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
  h public.remote_the_deal_hands_v2;
  my_slot text;
  my_hand jsonb;
  round_index integer;
  offer_key text;
  row_count integer;
  p1_item jsonb;
  p2_item jsonb;
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'the_deal' or r.status <> 'active' then raise exception 'the deal not active'; end if;
  if r.state->>'phase' <> 'offering' then raise exception 'the deal is not accepting offers'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into h from public.remote_the_deal_hands_v2 where session_id=s.id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  my_hand := case when my_slot='player1' then h.player1_hand else h.player2_hand end;
  if not exists (select 1 from jsonb_array_elements(my_hand) e where (e.value->>'kind') || ':' || (e.value->>'id')=p_item_key)
  then raise exception 'offered item is not in your hand'; end if;

  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  offer_key := format('the_deal:offer:%s',round_index);
  insert into public.remote_night_game_secret_choices_v2(session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at)
  values(s.id,'the_deal',offer_key,my_slot,auth.uid(),jsonb_build_object('itemKey',p_item_key),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'the deal offer already locked'; end if;

  st := jsonb_set(r.state,array['offerLocks',my_slot],'true'::jsonb,true);
  select count(*) into row_count from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=offer_key;
  if row_count=2 then
    select e.value into p1_item from public.remote_night_game_secret_choices_v2 c
    cross join jsonb_array_elements(h.player1_hand) e
    where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=offer_key and c.owner_slot='player1'
      and (e.value->>'kind') || ':' || (e.value->>'id')=c.payload->>'itemKey';
    select e.value into p2_item from public.remote_night_game_secret_choices_v2 c
    cross join jsonb_array_elements(h.player2_hand) e
    where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=offer_key and c.owner_slot='player2'
      and (e.value->>'kind') || ':' || (e.value->>'id')=c.payload->>'itemKey';
    if p1_item is null or p2_item is null then raise exception 'the deal offer item missing'; end if;
    st := jsonb_set(st,'{phase}',to_jsonb('deciding'::text),true);
    st := jsonb_set(st,'{offerValues}',jsonb_build_object('player1',(p1_item->>'value')::integer,'player2',(p2_item->>'value')::integer),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_the_deal_decide_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_decision text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  h public.remote_the_deal_hands_v2;
  my_slot text;
  round_index integer;
  offer_key text;
  decision_key text;
  row_count integer;
  p1_decision text;
  p2_decision text;
  p1_key text;
  p2_key text;
  p1_item jsonb;
  p2_item jsonb;
  next_h1 jsonb;
  next_h2 jsonb;
  changed boolean;
  swapped boolean := false;
  st jsonb;
  score1 jsonb;
  score2 jsonb;
  outcome jsonb;
begin
  if p_decision not in ('accept','change','soft_pass') then raise exception 'invalid the deal decision'; end if;
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'the_deal' or r.status <> 'active' then raise exception 'the deal not active'; end if;
  if r.state->>'phase' <> 'deciding' then raise exception 'the deal is not accepting decisions'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into h from public.remote_the_deal_hands_v2 where session_id=s.id for update;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  offer_key := format('the_deal:offer:%s',round_index);
  decision_key := format('the_deal:decision:%s',round_index);

  insert into public.remote_night_game_secret_choices_v2(session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at)
  values(s.id,'the_deal',decision_key,my_slot,auth.uid(),jsonb_build_object('decision',p_decision),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'the deal decision already locked'; end if;
  st := jsonb_set(r.state,array['decisionLocks',my_slot],'true'::jsonb,true);
  select count(*) into row_count from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=decision_key;
  if row_count<2 then
    update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;

  select payload->>'decision' into p1_decision from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=decision_key and c.owner_slot='player1';
  select payload->>'decision' into p2_decision from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=decision_key and c.owner_slot='player2';
  changed := (p1_decision='change' or p2_decision='change') and not coalesce((st->>'changeUsed')::boolean,false);
  if changed then
    delete from public.remote_night_game_secret_choices_v2 c
    where c.session_id=s.id and c.game_id='the_deal' and c.choice_key in (offer_key,decision_key);
    st := jsonb_set(st,'{phase}',to_jsonb('offering'::text),true);
    st := jsonb_set(st,'{offerLocks}',jsonb_build_object('player1',false,'player2',false),true);
    st := jsonb_set(st,'{decisionLocks}',jsonb_build_object('player1',false,'player2',false),true);
    st := jsonb_set(st,'{offerValues}','null'::jsonb,true);
    st := jsonb_set(st,'{changeUsed}','true'::jsonb,true);
    st := jsonb_set(st,'{lastRound}',jsonb_build_object('index',round_index,'result','change','executionConsent',false),true);
    update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;

  select payload->>'itemKey' into p1_key from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=offer_key and c.owner_slot='player1';
  select payload->>'itemKey' into p2_key from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=offer_key and c.owner_slot='player2';
  select e.value into p1_item from jsonb_array_elements(h.player1_hand) as e(value)
  where (e.value->>'kind') || ':' || (e.value->>'id')=p1_key;
  select e.value into p2_item from jsonb_array_elements(h.player2_hand) as e(value)
  where (e.value->>'kind') || ':' || (e.value->>'id')=p2_key;
  swapped := p1_decision='accept' and p2_decision='accept';
  if swapped then
    select jsonb_agg(case when (e.value->>'kind') || ':' || (e.value->>'id')=p1_key then p2_item else e.value end order by e.ord)
    into next_h1 from jsonb_array_elements(h.player1_hand) with ordinality as e(value,ord);
    select jsonb_agg(case when (e.value->>'kind') || ':' || (e.value->>'id')=p2_key then p1_item else e.value end order by e.ord)
    into next_h2 from jsonb_array_elements(h.player2_hand) with ordinality as e(value,ord);
    update public.remote_the_deal_hands_v2 set player1_hand=next_h1,player2_hand=next_h2,updated_at=now() where session_id=s.id;
  else
    next_h1 := h.player1_hand;
    next_h2 := h.player2_hand;
  end if;
  update public.remote_night_game_secret_choices_v2 c set revealed_at=coalesce(c.revealed_at,now())
  where c.session_id=s.id and c.game_id='the_deal' and c.choice_key=decision_key;
  st := jsonb_set(st,'{lastRound}',jsonb_build_object(
    'index',round_index,'player1Decision',p1_decision,'player2Decision',p2_decision,
    'offerValues',st->'offerValues','swapped',swapped,'executionConsent',false
  ),true);
  st := jsonb_set(st,'{decisionLocks}',jsonb_build_object('player1',true,'player2',true),true);

  if round_index>=4 then
    score1 := public.remote_the_deal_score_v2(next_h1);
    score2 := public.remote_the_deal_score_v2(next_h2);
    outcome := jsonb_build_object(
      'type','competitive','reason','the_deal_complete','player1Hand',next_h1,'player2Hand',next_h2,
      'player1Score',score1,'player2Score',score2,
      'winnerSlot',case when (score1->>'total')::integer>(score2->>'total')::integer then 'player1'
                        when (score2->>'total')::integer>(score1->>'total')::integer then 'player2' else null end,
      'executionConsent',false
    );
    st := jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st := jsonb_set(st,'{roundIndex}',to_jsonb(5),true);
    st := jsonb_set(st,'{outcome}',outcome,true);
  else
    st := jsonb_set(st,'{phase}',to_jsonb('revealed'::text),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,
    status=case when st->>'phase'='complete' then 'completed' else 'active' end,
    revision=revision+1,completed_at=case when st->>'phase'='complete' then now() else null end where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_the_deal_advance_v2(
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
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'the_deal' or r.status <> 'active' then raise exception 'the deal not active'; end if;
  if r.state->>'phase' <> 'revealed' then raise exception 'the deal round is not revealed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if public.remote_v2_slot_for_user(s,auth.uid()) is null then raise exception 'not a participant'; end if;
  round_index := coalesce((r.state->>'roundIndex')::integer,0);
  if round_index not between 0 and 3 then raise exception 'the deal already complete'; end if;
  st := r.state;
  st := jsonb_set(st,'{phase}',to_jsonb('offering'::text),true);
  st := jsonb_set(st,'{roundIndex}',to_jsonb(round_index+1),true);
  st := jsonb_set(st,'{offerLocks}',jsonb_build_object('player1',false,'player2',false),true);
  st := jsonb_set(st,'{decisionLocks}',jsonb_build_object('player1',false,'player2',false),true);
  st := jsonb_set(st,'{offerValues}','null'::jsonb,true);
  st := jsonb_set(st,'{changeUsed}','false'::jsonb,true);
  update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_the_deal_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.get_remote_the_deal_assets_v2(uuid) from public;
revoke execute on function public.remote_the_deal_offer_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_the_deal_decide_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_the_deal_advance_v2(uuid,bigint) from public;

grant execute on function public.start_locked_remote_the_deal_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.get_remote_the_deal_assets_v2(uuid) to authenticated;
grant execute on function public.remote_the_deal_offer_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_the_deal_decide_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_the_deal_advance_v2(uuid,bigint) to authenticated;
