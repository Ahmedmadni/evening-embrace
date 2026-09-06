-- R19: Midnight Memory / ذاكرة منتصف الليل on Remote Session V2.
-- Prerequisite: R13-R18 migrations. The server owns the 4x4 board order.
-- Position matches enter a final reward pool and never imply execution consent.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory'
    )
  );

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check check (
    game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory'
    )
  );

create table if not exists public.remote_midnight_memory_board_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  board jsonb not null check (jsonb_typeof(board)='array' and jsonb_array_length(board)=16),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_midnight_memory_board_v2 enable row level security;
revoke all on table public.remote_midnight_memory_board_v2 from public;
revoke all on table public.remote_midnight_memory_board_v2 from anon;
revoke all on table public.remote_midnight_memory_board_v2 from authenticated;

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
    result := array_append(result,'midnight_memory');
  end if;
  if 'winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids) then result := array_append(result,'commands'); end if;
  if 'private_rewards'=any(mutual_ids) and ('winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids)) then result := array_append(result,'mixed'); end if;

  sequence_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(sequence_kinds) >= 2 then result := array_append(result,'secret_sequence'); end if;
  if cardinality(sequence_kinds) >= 1 then
    result := array_append(result,'midnight_draft'); result := array_append(result,'intimacy_sync'); result := array_append(result,'secret_auction');
  end if;
  if 'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds) then
    result := array_append(result,'the_deal');
  elsif 'command'=any(sequence_kinds) then
    select count(*) into eligible_command_count from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic'),public.remote_secret_sequence_command_intensity_v2(c.intensity));
    if eligible_command_count >= 10 then result := array_append(result,'the_deal'); end if;
  end if;
  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids)
     or 'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds) or 'command'=any(sequence_kinds)
  then result := array_append(result,'chain_reaction'); end if;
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
    'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory'
  ) then raise exception 'invalid game'; end if;
  s := public.assert_remote_game_lobby_ready_v2(p_session_id);
  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);
  if not (p_game_id=any(allowed_ids)) then raise exception 'game not allowed by mutual preferences'; end if;
  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  insert into public.remote_night_game_lobby_v2 as lobby(
    session_id,proposed_game,proposed_by,proposal_version,player1_confirmed,player2_confirmed,locked_game
  ) values(s.id,p_game_id,auth.uid(),1,my_slot='player1',my_slot='player2',null)
  on conflict(session_id) do update set
    proposed_game=excluded.proposed_game,proposed_by=excluded.proposed_by,
    proposal_version=lobby.proposal_version+1,player1_confirmed=(my_slot='player1'),
    player2_confirmed=(my_slot='player2'),locked_game=null;
  perform public.sync_remote_game_lobby_v2(s.id);
  return public.get_remote_game_lobby_v2(s.id);
end;
$$;

revoke execute on function public.propose_remote_game_v2(uuid,text) from public;
grant execute on function public.propose_remote_game_v2(uuid,text) to authenticated;

create or replace function public.remote_game_secret_choice_submit_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice_key text,p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2; my_slot text;
begin
  if p_choice_key is null or char_length(p_choice_key) not between 1 and 64
     or p_choice_key !~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$' then raise exception 'invalid secret choice key'; end if;
  if p_payload is null or jsonb_typeof(p_payload)='null' then raise exception 'secret choice payload required'; end if;
  if octet_length(p_payload::text) > 4096 then raise exception 'secret choice payload too large'; end if;
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory') then raise exception 'use specialized game rpc'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  insert into public.remote_night_game_secret_choices_v2(session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at)
  values(s.id,r.game_id,p_choice_key,my_slot,auth.uid(),p_payload,now(),null)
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
  r public.remote_night_game_runtime_v2; p1 jsonb; p2 jsonb; row_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory') then raise exception 'use specialized game rpc'; end if;
  select count(*) into row_count from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  if row_count <> 2 then raise exception 'both players must lock before reveal'; end if;
  select payload into p1 from public.remote_night_game_secret_choices_v2 where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2 where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key and owner_slot='player2';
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

create or replace function public.start_locked_remote_midnight_memory_v2(
  p_session_id uuid,p_expected_session_revision bigint,p_active_position_ids jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; l public.remote_night_game_lobby_v2;
  sampled_positions jsonb; pair_defs jsonb := '[]'::jsonb; board_cards jsonb;
  position_id integer; next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision<>p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase<>'game_selected' then raise exception 'game is not jointly confirmed'; end if;
  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game<>'midnight_memory' or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'midnight memory not jointly confirmed'; end if;
  if p_active_position_ids is null or jsonb_typeof(p_active_position_ids)<>'array'
     or jsonb_array_length(p_active_position_ids)>250 then raise exception 'invalid position pool'; end if;
  if exists(select 1 from jsonb_array_elements(p_active_position_ids) p
    where jsonb_typeof(p.value)<>'number' or (p.value::text)::integer<=0)
  then raise exception 'invalid position pool'; end if;

  select coalesce(jsonb_agg(id),'[]'::jsonb) into sampled_positions
  from (
    select id from (
      select distinct (p.value::text)::integer id from jsonb_array_elements(p_active_position_ids) p
    ) unique_ids order by random() limit 4
  ) picked;
  if jsonb_array_length(sampled_positions)<>4 then raise exception 'midnight memory needs four position pairs'; end if;

  for position_id in select (p.value::text)::integer from jsonb_array_elements(sampled_positions) p loop
    pair_defs := pair_defs || jsonb_build_array(jsonb_build_object(
      'pairKey','position:'||position_id,'kind','position','positionId',position_id,'points',20
    ));
  end loop;
  pair_defs := pair_defs || jsonb_build_array(
    jsonb_build_object('pairKey','power:command','kind','command','points',15),
    jsonb_build_object('pairKey','power:fire','kind','fire','points',25),
    jsonb_build_object('pairKey','power:love','kind','love','points',10),
    jsonb_build_object('pairKey','power:swap','kind','swap','points',10)
  );

  select jsonb_agg(card || jsonb_build_object('slot',slot) order by slot) into board_cards
  from (
    select e.value card,(row_number() over(order by random())-1)::integer slot
    from jsonb_array_elements(pair_defs || pair_defs) e
  ) shuffled;
  if jsonb_array_length(board_cards)<>16 then raise exception 'invalid midnight memory board'; end if;

  insert into public.remote_midnight_memory_board_v2 as saved(session_id,board,created_at,updated_at)
  values(s.id,board_cards,now(),now())
  on conflict(session_id) do update set board=excluded.board,updated_at=now();
  next_state := jsonb_build_object(
    'version',1,'game','midnight_memory','phase','pick_first',
    'boardSeed',md5(random()::text||clock_timestamp()::text||s.id::text),
    'revealedSlots','[]'::jsonb,'matchedSlots','[]'::jsonb,'firstSlot',null,
    'currentTurn','player1','scores',jsonb_build_object('player1',0,'player2',0),
    'finalPool','[]'::jsonb,'pendingPower',null,'lastResult',null,'outcome',null,
    'executionConsent',false
  );
  insert into public.remote_night_game_runtime_v2 as runtime(session_id,game_id,status,current_turn,state,revision,started_at,completed_at)
  values(s.id,'midnight_memory','active','player1',next_state,0,now(),null)
  on conflict(session_id) do update set game_id=excluded.game_id,status='active',current_turn='player1',state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set status='active',current_game='midnight_memory',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_midnight_memory_assets_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  saved public.remote_midnight_memory_board_v2; visible_board jsonb; my_slot text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2 where session_id=s.id and game_id='midnight_memory';
  select * into saved from public.remote_midnight_memory_board_v2 where session_id=s.id;
  if r.session_id is null or saved.session_id is null then raise exception 'midnight memory not active'; end if;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());

  select jsonb_agg(
    case when exists(
      select 1 from jsonb_array_elements_text(coalesce(r.state->'revealedSlots','[]'::jsonb)) x
      where x.value::integer=(card.value->>'slot')::integer
    ) or exists(
      select 1 from jsonb_array_elements_text(coalesce(r.state->'matchedSlots','[]'::jsonb)) x
      where x.value::integer=(card.value->>'slot')::integer
    ) then jsonb_build_object(
      'slot',(card.value->>'slot')::integer,'kind',card.value->>'kind',
      'positionId',case when card.value->>'kind'='position' then (card.value->>'positionId')::integer else null end,
      'matched',exists(
        select 1 from jsonb_array_elements_text(coalesce(r.state->'matchedSlots','[]'::jsonb)) m
        where m.value::integer=(card.value->>'slot')::integer
      )
    ) else jsonb_build_object('slot',(card.value->>'slot')::integer,'matched',false) end
    order by (card.value->>'slot')::integer
  ) into visible_board from jsonb_array_elements(saved.board) card;
  return jsonb_build_object('sessionId',s.id,'mySlot',my_slot,'board',visible_board);
end;
$$;

create or replace function public.remote_midnight_memory_flip_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_slot integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  saved public.remote_midnight_memory_board_v2; st jsonb; my_slot text; first_slot integer;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'midnight_memory' or r.status<>'active' or r.state->>'phase' not in ('pick_first','pick_second')
  then raise exception 'midnight memory flip not active'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into saved from public.remote_midnight_memory_board_v2 where session_id=s.id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or my_slot<>r.state->>'currentTurn' then raise exception 'not your midnight memory turn'; end if;
  if p_slot not between 0 and 15 or not exists(
    select 1 from jsonb_array_elements(saved.board) card where (card.value->>'slot')::integer=p_slot
  ) then raise exception 'invalid midnight memory slot'; end if;
  if exists(select 1 from jsonb_array_elements_text(coalesce(r.state->'matchedSlots','[]'::jsonb)) x where x.value::integer=p_slot)
     or exists(select 1 from jsonb_array_elements_text(coalesce(r.state->'revealedSlots','[]'::jsonb)) x where x.value::integer=p_slot)
  then raise exception 'midnight memory slot unavailable'; end if;

  st:=r.state;
  if st->>'phase'='pick_first' then
    st:=jsonb_set(st,'{revealedSlots}',jsonb_build_array(p_slot),true);
    st:=jsonb_set(st,'{firstSlot}',to_jsonb(p_slot),true);
    st:=jsonb_set(st,'{phase}',to_jsonb('pick_second'::text),true);
    st:=jsonb_set(st,'{lastResult}','null'::jsonb,true);
  else
    first_slot:=(st->>'firstSlot')::integer;
    if first_slot=p_slot then raise exception 'choose a different midnight memory slot'; end if;
    st:=jsonb_set(st,'{revealedSlots}',jsonb_build_array(first_slot,p_slot),true);
    st:=jsonb_set(st,'{phase}',to_jsonb('resolve_pair'::text),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,current_turn=st->>'currentTurn',revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_midnight_memory_resolve_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  saved public.remote_midnight_memory_board_v2; st jsonb; first_card jsonb; second_card jsonb;
  my_slot text; other_slot text; card_kind text; first_slot integer; second_slot integer;
  matched boolean; matched_slots jsonb; final_pool jsonb; all_matched boolean;
  my_score integer; other_score integer; points_awarded integer; shared_bonus integer:=0;
  turn_kept boolean:=false; winner text; outcome jsonb;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'midnight_memory' or r.status<>'active' or r.state->>'phase'<>'resolve_pair'
  then raise exception 'midnight memory pair not ready'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into saved from public.remote_midnight_memory_board_v2 where session_id=s.id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or my_slot<>r.state->>'currentTurn' then raise exception 'not your midnight memory turn'; end if;
  other_slot:=public.remote_v2_other_slot(my_slot);
  first_slot:=(r.state->'revealedSlots'->>0)::integer;
  second_slot:=(r.state->'revealedSlots'->>1)::integer;
  select card.value into first_card from jsonb_array_elements(saved.board) card where (card.value->>'slot')::integer=first_slot;
  select card.value into second_card from jsonb_array_elements(saved.board) card where (card.value->>'slot')::integer=second_slot;
  if first_card is null or second_card is null then raise exception 'midnight memory cards not found'; end if;

  st:=r.state;
  matched:=first_card->>'pairKey'=second_card->>'pairKey';
  card_kind:=first_card->>'kind';
  if matched then
    points_awarded:=coalesce((first_card->>'points')::integer,10);
    my_score:=coalesce((st #>> array['scores',my_slot])::integer,0)+points_awarded;
    other_score:=coalesce((st #>> array['scores',other_slot])::integer,0);
    if card_kind='love' then other_score:=other_score+5; shared_bonus:=5; end if;
    st:=jsonb_set(st,array['scores',my_slot],to_jsonb(my_score),true);
    st:=jsonb_set(st,array['scores',other_slot],to_jsonb(other_score),true);
    matched_slots:=coalesce(st->'matchedSlots','[]'::jsonb) || jsonb_build_array(first_slot,second_slot);
    st:=jsonb_set(st,'{matchedSlots}',matched_slots,true);
    if card_kind='position' then
      final_pool:=coalesce(st->'finalPool','[]'::jsonb) || jsonb_build_array((first_card->>'positionId')::integer);
      st:=jsonb_set(st,'{finalPool}',final_pool,true);
    end if;
    all_matched:=jsonb_array_length(matched_slots)=16;
    turn_kept:=card_kind='command';
    st:=jsonb_set(st,'{revealedSlots}','[]'::jsonb,true);
    st:=jsonb_set(st,'{firstSlot}','null'::jsonb,true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'matched',true,'pairKind',card_kind,'pointsAwarded',points_awarded,
      'sharedBonus',shared_bonus,'turnKept',turn_kept,'executionConsent',false
    ),true);
    if card_kind='swap' then
      st:=jsonb_set(st,'{phase}',to_jsonb('power_choice'::text),true);
      st:=jsonb_set(st,'{pendingPower}',jsonb_build_object('kind','swap','ownerSlot',my_slot,'completeAfter',all_matched),true);
    elsif all_matched then
      winner:=case
        when (st #>> '{scores,player1}')::integer>(st #>> '{scores,player2}')::integer then 'player1'
        when (st #>> '{scores,player2}')::integer>(st #>> '{scores,player1}')::integer then 'player2'
        else 'tie' end;
      outcome:=jsonb_build_object('type','highest_score','winner',winner,'scores',st->'scores',
        'finalPool',st->'finalPool','executionConsent',false,'passPenalty',0);
      st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
      st:=jsonb_set(st,'{outcome}',outcome,true);
    else
      st:=jsonb_set(st,'{phase}',to_jsonb('pick_first'::text),true);
      st:=jsonb_set(st,'{currentTurn}',to_jsonb(case when turn_kept then my_slot else other_slot end),true);
    end if;
  else
    st:=jsonb_set(st,'{revealedSlots}','[]'::jsonb,true);
    st:=jsonb_set(st,'{firstSlot}','null'::jsonb,true);
    st:=jsonb_set(st,'{phase}',to_jsonb('pick_first'::text),true);
    st:=jsonb_set(st,'{currentTurn}',to_jsonb(other_slot),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'matched',false,'pointsAwarded',0,'turnKept',false,'executionConsent',false
    ),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,
    status=case when st->>'phase'='complete' then 'completed' else 'active' end,
    current_turn=case when st->>'phase'='complete' then null else st->>'currentTurn' end,
    revision=revision+1,completed_at=case when st->>'phase'='complete' then now() else null end
  where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_midnight_memory_power_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_use_power boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; other_slot text; p1_score integer; p2_score integer;
  complete_after boolean; winner text; outcome jsonb;
begin
  if p_use_power is null then raise exception 'power choice required'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'midnight_memory' or r.status<>'active' or r.state->>'phase'<>'power_choice'
     or r.state #>> '{pendingPower,kind}'<>'swap'
  then raise exception 'midnight memory power not ready'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or my_slot<>r.state #>> '{pendingPower,ownerSlot}' then raise exception 'not your midnight memory power'; end if;
  other_slot:=public.remote_v2_other_slot(my_slot);
  complete_after:=coalesce((r.state #>> '{pendingPower,completeAfter}')::boolean,false);
  st:=r.state;
  if p_use_power then
    p1_score:=coalesce((st #>> '{scores,player1}')::integer,0);
    p2_score:=coalesce((st #>> '{scores,player2}')::integer,0);
    st:=jsonb_set(st,'{scores,player1}',to_jsonb(p2_score),true);
    st:=jsonb_set(st,'{scores,player2}',to_jsonb(p1_score),true);
  end if;
  st:=jsonb_set(st,'{pendingPower}','null'::jsonb,true);
  st:=jsonb_set(st,'{lastResult}',coalesce(st->'lastResult','{}'::jsonb) || jsonb_build_object('powerUsed',p_use_power),true);
  if complete_after then
    winner:=case
      when (st #>> '{scores,player1}')::integer>(st #>> '{scores,player2}')::integer then 'player1'
      when (st #>> '{scores,player2}')::integer>(st #>> '{scores,player1}')::integer then 'player2'
      else 'tie' end;
    outcome:=jsonb_build_object('type','highest_score','winner',winner,'scores',st->'scores',
      'finalPool',st->'finalPool','executionConsent',false,'passPenalty',0);
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
  else
    st:=jsonb_set(st,'{phase}',to_jsonb('pick_first'::text),true);
    st:=jsonb_set(st,'{currentTurn}',to_jsonb(other_slot),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,
    status=case when st->>'phase'='complete' then 'completed' else 'active' end,
    current_turn=case when st->>'phase'='complete' then null else st->>'currentTurn' end,
    revision=revision+1,completed_at=case when st->>'phase'='complete' then now() else null end
  where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_midnight_memory_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.get_remote_midnight_memory_assets_v2(uuid) from public;
revoke execute on function public.remote_midnight_memory_flip_v2(uuid,bigint,integer) from public;
revoke execute on function public.remote_midnight_memory_resolve_v2(uuid,bigint) from public;
revoke execute on function public.remote_midnight_memory_power_v2(uuid,bigint,boolean) from public;
grant execute on function public.start_locked_remote_midnight_memory_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.get_remote_midnight_memory_assets_v2(uuid) to authenticated;
grant execute on function public.remote_midnight_memory_flip_v2(uuid,bigint,integer) to authenticated;
grant execute on function public.remote_midnight_memory_resolve_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_midnight_memory_power_v2(uuid,bigint,boolean) to authenticated;
