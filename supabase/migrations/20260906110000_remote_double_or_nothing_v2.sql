-- R20: Double or Nothing on Remote Session V2.
-- Five server-authoritative dice matches with private Attack/Defend modifiers.
-- Position content enters only the final reward layer and never implies consent.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing'
    )
  );

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check check (
    game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing'
    )
  );

create table if not exists public.remote_double_or_nothing_rewards_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  position_ids jsonb not null check (jsonb_typeof(position_ids)='array' and jsonb_array_length(position_ids)<=5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_double_or_nothing_rewards_v2 enable row level security;
revoke all on table public.remote_double_or_nothing_rewards_v2 from public;
revoke all on table public.remote_double_or_nothing_rewards_v2 from anon;
revoke all on table public.remote_double_or_nothing_rewards_v2 from authenticated;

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
  result text[] := array['board','dice_duel','double_or_nothing']::text[];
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
    result := array_append(result,'midnight_draft');
    result := array_append(result,'intimacy_sync');
    result := array_append(result,'secret_auction');
  end if;
  if 'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds) then
    result := array_append(result,'the_deal');
  elsif 'command'=any(sequence_kinds) then
    select count(*) into eligible_command_count from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(
        coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic'),
        public.remote_secret_sequence_command_intensity_v2(c.intensity)
      );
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
    'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
    'double_or_nothing'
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

-- Keep generic choice entry points away from every specialized game validator.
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
  if r.game_id in (
    'secret_sequence','midnight_draft','intimacy_sync','secret_auction',
    'the_deal','chain_reaction','midnight_memory','double_or_nothing'
  ) then raise exception 'use specialized game rpc'; end if;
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
  r public.remote_night_game_runtime_v2; p1 jsonb; p2 jsonb; row_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in (
    'secret_sequence','midnight_draft','intimacy_sync','secret_auction',
    'the_deal','chain_reaction','midnight_memory','double_or_nothing'
  ) then raise exception 'use specialized game rpc'; end if;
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

create or replace function public.start_locked_remote_double_or_nothing_v2(
  p_session_id uuid,p_expected_session_revision bigint,p_active_position_ids jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; l public.remote_night_game_lobby_v2;
  mutual_ids text[] := array[]::text[]; reward_positions jsonb := '[]'::jsonb; next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision<>p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase<>'game_selected' then raise exception 'game is not jointly confirmed'; end if;
  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game<>'double_or_nothing'
     or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'double or nothing not jointly confirmed'; end if;
  if p_active_position_ids is null or jsonb_typeof(p_active_position_ids)<>'array'
     or jsonb_array_length(p_active_position_ids)>250 then raise exception 'invalid position pool'; end if;
  if exists(
    select 1 from jsonb_array_elements(p_active_position_ids) p
    where jsonb_typeof(p.value)<>'number' or (p.value::text)::integer<=0
  ) then raise exception 'invalid position pool'; end if;

  select coalesce(array_agg(value::text),array[]::text[]) into mutual_ids
  from jsonb_array_elements_text(coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb));
  if 'private_rewards'=any(mutual_ids) then
    select coalesce(jsonb_agg(id),'[]'::jsonb) into reward_positions
    from (
      select id from (
        select distinct (p.value::text)::integer id from jsonb_array_elements(p_active_position_ids) p
      ) unique_ids order by random() limit 5
    ) picked;
  end if;

  insert into public.remote_double_or_nothing_rewards_v2 as saved(session_id,position_ids,created_at,updated_at)
  values(s.id,reward_positions,now(),now())
  on conflict(session_id) do update set position_ids=excluded.position_ids,updated_at=now();
  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='double_or_nothing';

  next_state := jsonb_build_object(
    'version',1,'game','double_or_nothing','phase','modifier_choice','turn',null,
    'healthP1',12,'healthP2',12,'tokens',jsonb_build_object('player1',2,'player2',2),
    'points',jsonb_build_object('player1',0,'player2',0),'roll',jsonb_build_object(),
    'modifiers',jsonb_build_object('player1',null,'player2',null),
    'stances',jsonb_build_object('player1',null,'player2',null),
    'rerollDecisions',jsonb_build_object('player1',null,'player2',null),
    'matchNumber',1,'maxMatches',5,'finalPool','[]'::jsonb,'lastResult',null,'outcome',null,
    'executionConsent',false,'passPenalty',0
  );
  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(s.id,'double_or_nothing','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set
    game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set
    status='active',current_game='double_or_nothing',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_double_or_nothing_modifier_status_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  my_slot text; partner_slot text; modifier_key text;
  my_locked boolean := false; partner_locked boolean := false; both_locked boolean := false; is_revealed boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2
  where session_id=s.id and game_id='double_or_nothing';
  if r.session_id is null then raise exception 'double or nothing not active'; end if;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  partner_slot:=public.remote_v2_other_slot(my_slot);
  modifier_key:='modifier:'||coalesce((r.state->>'matchNumber')::integer,1)::text;
  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=partner_slot),false),
    count(*)=2,
    coalesce(bool_and(revealed_at is not null),false)
  into my_locked,partner_locked,both_locked,is_revealed
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='double_or_nothing' and choice_key=modifier_key;
  return jsonb_build_object(
    'choiceKey',modifier_key,'matchNumber',coalesce((r.state->>'matchNumber')::integer,1),
    'myLocked',my_locked,'partnerLocked',partner_locked,'bothLocked',both_locked,'revealed',is_revealed
  );
end;
$$;

create or replace function public.remote_double_or_nothing_submit_modifier_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_modifier text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  my_slot text; modifier_key text; locked_count integer;
begin
  if p_modifier is null or p_modifier not in ('attack','defend') then raise exception 'invalid modifier'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'double_or_nothing' or r.status<>'active' then raise exception 'double or nothing not active'; end if;
  if r.state->>'phase'<>'modifier_choice' then raise exception 'modifier choice is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  modifier_key:='modifier:'||coalesce((r.state->>'matchNumber')::integer,1)::text;
  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(s.id,'double_or_nothing',modifier_key,my_slot,auth.uid(),jsonb_build_object('modifier',p_modifier),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'modifier already locked'; end if;
  select count(*) into locked_count from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='double_or_nothing' and choice_key=modifier_key;
  update public.remote_night_game_runtime_v2 set
    state=case when locked_count=2 then
      jsonb_set(jsonb_set(state,'{phase}',to_jsonb('stance'::text),true),'{turn}',to_jsonb('player1'::text),true)
      else state end,
    current_turn=case when locked_count=2 then 'player1' else null end,
    revision=revision+1
  where session_id=s.id;
  return public.get_remote_double_or_nothing_modifier_status_v2(s.id);
end;
$$;

create or replace function public.remote_double_or_nothing_choose_stance_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_stance text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; other_slot text; roll_p1 integer; roll_p2 integer;
begin
  if p_stance is null or p_stance not in ('risk','safe') then raise exception 'invalid stance'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'double_or_nothing' or r.status<>'active' then raise exception 'double or nothing not active'; end if;
  if r.state->>'phase'<>'stance' then raise exception 'stance choice is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or r.current_turn<>my_slot then raise exception 'not your double or nothing turn'; end if;
  other_slot:=public.remote_v2_other_slot(my_slot); st:=r.state;
  st:=jsonb_set(st,array['stances',my_slot],to_jsonb(p_stance),true);
  if my_slot='player1' then
    st:=jsonb_set(st,'{turn}',to_jsonb(other_slot),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=other_slot,revision=revision+1 where session_id=s.id;
  else
    roll_p1:=public.remote_game_rng_int_v2(1,6); roll_p2:=public.remote_game_rng_int_v2(1,6);
    st:=jsonb_set(st,'{roll}',jsonb_build_object('player1',roll_p1,'player2',roll_p2),true);
    st:=jsonb_set(st,'{phase}',to_jsonb('reroll'::text),true);
    st:=jsonb_set(st,'{turn}',to_jsonb('player1'::text),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn='player1',revision=revision+1 where session_id=s.id;
  end if;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_double_or_nothing_reroll_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_reroll boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  saved public.remote_double_or_nothing_rewards_v2; st jsonb; my_slot text; other_slot text;
  token_count integer; match_number integer; max_matches integer;
  roll_p1 integer; roll_p2 integer; health_p1 integer; health_p2 integer; points_p1 integer; points_p2 integer;
  stance_p1 text; stance_p2 text; modifier_p1 text; modifier_p2 text;
  payload_p1 jsonb; payload_p2 jsonb; power_p1 integer; power_p2 integer; damage integer := 0;
  winner_slot text; overall_winner text; position_id integer; final_pool jsonb; modifier_key text; outcome jsonb;
begin
  if p_reroll is null then raise exception 'reroll decision required'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'double_or_nothing' or r.status<>'active' then raise exception 'double or nothing not active'; end if;
  if r.state->>'phase'<>'reroll' then raise exception 'reroll choice is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or r.current_turn<>my_slot then raise exception 'not your double or nothing turn'; end if;
  other_slot:=public.remote_v2_other_slot(my_slot); st:=r.state;
  token_count:=coalesce((st #>> array['tokens',my_slot])::integer,0);
  if p_reroll and token_count<=0 then raise exception 'no fire tokens left'; end if;
  if p_reroll then
    st:=jsonb_set(st,array['tokens',my_slot],to_jsonb(token_count-1),true);
    st:=jsonb_set(st,array['roll',my_slot],to_jsonb(public.remote_game_rng_int_v2(1,6)),true);
  end if;
  st:=jsonb_set(st,array['rerollDecisions',my_slot],to_jsonb(case when p_reroll then 'spend' else 'save' end),true);
  if my_slot='player1' then
    st:=jsonb_set(st,'{turn}',to_jsonb(other_slot),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=other_slot,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;

  match_number:=coalesce((st->>'matchNumber')::integer,1);
  max_matches:=coalesce((st->>'maxMatches')::integer,5);
  modifier_key:='modifier:'||match_number::text;
  select payload into payload_p1 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='double_or_nothing' and choice_key=modifier_key and owner_slot='player1';
  select payload into payload_p2 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='double_or_nothing' and choice_key=modifier_key and owner_slot='player2';
  if payload_p1 is null or payload_p2 is null then raise exception 'both modifiers must be locked'; end if;
  modifier_p1:=payload_p1->>'modifier'; modifier_p2:=payload_p2->>'modifier';
  if modifier_p1 not in ('attack','defend') or modifier_p2 not in ('attack','defend') then raise exception 'invalid locked modifier'; end if;
  update public.remote_night_game_secret_choices_v2 set revealed_at=coalesce(revealed_at,now())
  where session_id=s.id and game_id='double_or_nothing' and choice_key=modifier_key;

  roll_p1:=coalesce((st #>> '{roll,player1}')::integer,1);
  roll_p2:=coalesce((st #>> '{roll,player2}')::integer,1);
  stance_p1:=coalesce(st #>> '{stances,player1}','safe');
  stance_p2:=coalesce(st #>> '{stances,player2}','safe');
  power_p1:=case when stance_p1='risk' and roll_p1=1 then 0 else roll_p1*(case when stance_p1='risk' then 2 else 1 end) end;
  power_p2:=case when stance_p2='risk' and roll_p2=1 then 0 else roll_p2*(case when stance_p2='risk' then 2 else 1 end) end;
  if modifier_p1='attack' then power_p1:=power_p1+2; end if;
  if modifier_p2='attack' then power_p2:=power_p2+2; end if;
  if modifier_p1='defend' then power_p2:=greatest(0,power_p2-2); end if;
  if modifier_p2='defend' then power_p1:=greatest(0,power_p1-2); end if;

  health_p1:=coalesce((st->>'healthP1')::integer,12);
  health_p2:=coalesce((st->>'healthP2')::integer,12);
  points_p1:=coalesce((st #>> '{points,player1}')::integer,0);
  points_p2:=coalesce((st #>> '{points,player2}')::integer,0);
  if power_p1>power_p2 then
    winner_slot:='player1'; damage:=least(6,greatest(1,power_p1-power_p2));
    health_p2:=greatest(0,health_p2-damage); points_p1:=points_p1+damage;
  elsif power_p2>power_p1 then
    winner_slot:='player2'; damage:=least(6,greatest(1,power_p2-power_p1));
    health_p1:=greatest(0,health_p1-damage); points_p2:=points_p2+damage;
  else winner_slot:=null; end if;

  select * into saved from public.remote_double_or_nothing_rewards_v2 where session_id=s.id;
  final_pool:=coalesce(st->'finalPool','[]'::jsonb);
  if winner_slot is not null and saved.session_id is not null
     and jsonb_array_length(saved.position_ids)>=match_number then
    position_id:=(saved.position_ids->>(match_number-1))::integer;
    final_pool:=final_pool||jsonb_build_array(jsonb_build_object(
      'positionId',position_id,'winnerSlot',winner_slot,'matchNumber',match_number
    ));
  end if;
  st:=jsonb_set(st,'{healthP1}',to_jsonb(health_p1),true);
  st:=jsonb_set(st,'{healthP2}',to_jsonb(health_p2),true);
  st:=jsonb_set(st,'{points}',jsonb_build_object('player1',points_p1,'player2',points_p2),true);
  st:=jsonb_set(st,'{modifiers}',jsonb_build_object('player1',modifier_p1,'player2',modifier_p2),true);
  st:=jsonb_set(st,'{finalPool}',final_pool,true);
  st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
    'matchNumber',match_number,'winnerSlot',winner_slot,'damage',damage,
    'rollP1',roll_p1,'rollP2',roll_p2,'powerP1',power_p1,'powerP2',power_p2,
    'modifierP1',modifier_p1,'modifierP2',modifier_p2,'stanceP1',stance_p1,'stanceP2',stance_p2,
    'positionId',position_id
  ),true);

  if health_p1=0 or health_p2=0 or match_number>=max_matches then
    if health_p1>health_p2 or (health_p1=health_p2 and points_p1>points_p2) then overall_winner:='player1';
    elsif health_p2>health_p1 or (health_p1=health_p2 and points_p2>points_p1) then overall_winner:='player2';
    else overall_winner:='tie'; end if;
    outcome:=jsonb_build_object(
      'type','competitive','winnerSlot',overall_winner,'reason','double_or_nothing_complete',
      'healthP1',health_p1,'healthP2',health_p2,'pointsP1',points_p1,'pointsP2',points_p2,
      'finalRewardPool',final_pool,'executionConsent',false,'passPenalty',0
    );
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
    st:=jsonb_set(st,'{turn}','null'::jsonb,true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
    perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
  else
    st:=jsonb_set(st,'{phase}',to_jsonb('match_result'::text),true);
    st:=jsonb_set(st,'{turn}',to_jsonb(coalesce(winner_slot,'player1')),true);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=coalesce(winner_slot,'player1'),revision=revision+1 where session_id=s.id;
  end if;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_double_or_nothing_next_match_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; match_number integer;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'double_or_nothing' or r.status<>'active' then raise exception 'double or nothing not active'; end if;
  if r.state->>'phase'<>'match_result' then raise exception 'match result not ready'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or r.current_turn<>my_slot then raise exception 'not your double or nothing turn'; end if;
  match_number:=coalesce((r.state->>'matchNumber')::integer,1)+1; st:=r.state;
  st:=jsonb_set(st,'{matchNumber}',to_jsonb(match_number),true);
  st:=jsonb_set(st,'{phase}',to_jsonb('modifier_choice'::text),true);
  st:=jsonb_set(st,'{turn}','null'::jsonb,true);
  st:=jsonb_set(st,'{roll}','{}'::jsonb,true);
  st:=jsonb_set(st,'{modifiers}',jsonb_build_object('player1',null,'player2',null),true);
  st:=jsonb_set(st,'{stances}',jsonb_build_object('player1',null,'player2',null),true);
  st:=jsonb_set(st,'{rerollDecisions}',jsonb_build_object('player1',null,'player2',null),true);
  update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_double_or_nothing_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.get_remote_double_or_nothing_modifier_status_v2(uuid) from public;
revoke execute on function public.remote_double_or_nothing_submit_modifier_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_double_or_nothing_choose_stance_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_double_or_nothing_reroll_v2(uuid,bigint,boolean) from public;
revoke execute on function public.remote_double_or_nothing_next_match_v2(uuid,bigint) from public;

grant execute on function public.start_locked_remote_double_or_nothing_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.get_remote_double_or_nothing_modifier_status_v2(uuid) to authenticated;
grant execute on function public.remote_double_or_nothing_submit_modifier_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_double_or_nothing_choose_stance_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_double_or_nothing_reroll_v2(uuid,bigint,boolean) to authenticated;
grant execute on function public.remote_double_or_nothing_next_match_v2(uuid,bigint) to authenticated;
