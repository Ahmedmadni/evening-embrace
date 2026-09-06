-- R18: Chain Reaction / سلسلة التفاعل on Remote Session V2.
-- Prerequisite: R13-R17 migrations. The game is cooperative. Individual
-- module and cash-out choices stay private; only aggregate results are shared.
-- Soft Pass replaces the module without penalty. A chain can be broken only
-- when both participants explicitly choose break_chain.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction'
    )
  );

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check check (
    game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction'
    )
  );

create table if not exists public.remote_chain_reaction_pool_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  modules jsonb not null check (jsonb_typeof(modules)='array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_chain_reaction_pool_v2 enable row level security;
revoke all on table public.remote_chain_reaction_pool_v2 from public;
revoke all on table public.remote_chain_reaction_pool_v2 from anon;
revoke all on table public.remote_chain_reaction_pool_v2 from authenticated;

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
    result := array_append(result,'positions'); result := array_append(result,'last_card_standing');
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
    'intimacy_sync','secret_auction','the_deal','chain_reaction'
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
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal','chain_reaction') then raise exception 'use specialized game rpc'; end if;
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
  if r.game_id in ('secret_sequence','midnight_draft','intimacy_sync','secret_auction','the_deal','chain_reaction') then raise exception 'use specialized game rpc'; end if;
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

create or replace function public.remote_chain_reaction_pick_module_v2(
  p_pool jsonb,p_completed jsonb,p_preferred text[] default null
)
returns jsonb
language plpgsql
security definer
volatile
set search_path = public
as $$
declare picked jsonb;
begin
  if jsonb_typeof(p_pool)<>'array' or jsonb_typeof(p_completed)<>'array' then raise exception 'invalid chain pool'; end if;
  select e.value into picked from jsonb_array_elements(p_pool) e
  where (p_preferred is null or e.value->>'kind'=any(p_preferred))
    and not exists (select 1 from jsonb_array_elements(p_completed) c where coalesce(c.value->>'sourceKey',c.value->>'key')=e.value->>'key')
  order by random() limit 1;
  if picked is null then
    select e.value into picked from jsonb_array_elements(p_pool) e
    where not exists (select 1 from jsonb_array_elements(p_completed) c where coalesce(c.value->>'sourceKey',c.value->>'key')=e.value->>'key')
    order by random() limit 1;
  end if;
  if picked is null then select e.value into picked from jsonb_array_elements(p_pool) e order by random() limit 1; end if;
  return picked;
end;
$$;

revoke execute on function public.remote_chain_reaction_pick_module_v2(jsonb,jsonb,text[]) from public;
revoke execute on function public.remote_chain_reaction_pick_module_v2(jsonb,jsonb,text[]) from authenticated;

create or replace function public.start_locked_remote_chain_reaction_v2(
  p_session_id uuid,p_expected_session_revision bigint,p_active_position_ids jsonb,p_question_ids jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; l public.remote_night_game_lobby_v2;
  effective_level text; mutual_ids jsonb; allowed_kinds text[];
  pool jsonb := '[]'::jsonb; current_module jsonb; next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision<>p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase<>'game_selected' then raise exception 'game is not jointly confirmed'; end if;
  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game<>'chain_reaction' or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'chain reaction not jointly confirmed'; end if;

  effective_level := coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic');
  mutual_ids := coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb);
  allowed_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if effective_level not in ('romantic','hot','after_hours') then raise exception 'invalid effective level'; end if;

  if exists(select 1 from jsonb_array_elements_text(mutual_ids) m where m.value in ('guess_partner','deep_questions')) then
    if p_question_ids is null or jsonb_typeof(p_question_ids)<>'array' or jsonb_array_length(p_question_ids)>250 then raise exception 'invalid question pool'; end if;
    if exists(select 1 from jsonb_array_elements(p_question_ids) q where jsonb_typeof(q.value)<>'string') then raise exception 'invalid question pool'; end if;
    select pool || coalesce(jsonb_agg(jsonb_build_object('key','know_me:'||qid,'kind','know_me','id',qid,'basePoints',20)),'[]'::jsonb)
    into pool from (
      select distinct q.value #>> '{}' qid from jsonb_array_elements(p_question_ids) q
      where public.remote_question_intensity_v2(q.value #>> '{}') is not null
        and public.remote_level_allows_intensity_v2(effective_level,public.remote_question_intensity_v2(q.value #>> '{}'))
    ) eligible_questions;
  end if;

  if 'position'=any(allowed_kinds) then
    if p_active_position_ids is null or jsonb_typeof(p_active_position_ids)<>'array' then raise exception 'active position pool required'; end if;
    if exists(select 1 from jsonb_array_elements(p_active_position_ids) p where jsonb_typeof(p.value)<>'number' or (p.value::text)::integer<=0) then raise exception 'invalid position pool'; end if;
    select pool || coalesce(jsonb_agg(jsonb_build_object(
      'key','position_set:'||group_id,'kind','position','id','set_'||group_id,
      'options',options,'basePoints',20
    ) order by group_id),'[]'::jsonb) into pool
    from (
      select ((ranked.rn-1)/3)::integer group_id,
        jsonb_agg(ranked.id order by ranked.rn) options
      from (
        select ids.id,row_number() over(order by random()) rn
        from (select distinct (p.value::text)::integer id from jsonb_array_elements(p_active_position_ids) p) ids
      ) ranked
      group by ((ranked.rn-1)/3)::integer
      having count(*)=3
    ) position_groups;
  end if;

  if 'dare'=any(allowed_kinds) then
    select pool || coalesce(jsonb_agg(jsonb_build_object('key','dare:'||d.id,'kind','dare','id',d.id,'basePoints',20)),'[]'::jsonb)
    into pool from (values
      ('dare_r1'),('dare_r2'),('dare_r3'),('dare_r4'),('dare_r5'),('dare_r6'),('dare_r7'),('dare_r8'),('dare_r9'),('dare_r10'),('dare_r11'),('dare_r12'),('dare_r13'),('dare_r14'),('dare_r15'),
      ('dare_h1'),('dare_h2'),('dare_h3'),('dare_h4'),('dare_h5'),('dare_h6'),('dare_h7'),('dare_h8'),('dare_h9'),('dare_h10'),('dare_h11'),('dare_h12'),('dare_h13'),('dare_h14'),('dare_h15'),
      ('dare_a1'),('dare_a2'),('dare_a3'),('dare_a4'),('dare_a5'),('dare_a6'),('dare_a7'),('dare_a8'),('dare_a9'),('dare_a10'),('dare_a11'),('dare_a12'),('dare_a13'),('dare_a14'),('dare_a15'),
      ('dare_c1'),('dare_c2'),('dare_c3')
    ) d(id) where public.remote_secret_sequence_dare_allowed_v2(d.id,effective_level,mutual_ids);
  end if;

  if 'command'=any(allowed_kinds) then
    select pool || coalesce(jsonb_agg(jsonb_build_object(
      'key','command:'||c.id,'kind','command','id',c.id,'text',c.text_snapshot,'intensity',c.intensity,
      'ownerSlot',case when c.owner_user_id=s.player1_id then 'player1' else 'player2' end,'basePoints',20
    )),'[]'::jsonb) into pool from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(effective_level,public.remote_secret_sequence_command_intensity_v2(c.intensity));
  end if;

  if jsonb_array_length(pool)<1 then raise exception 'chain reaction has no mutual modules'; end if;
  pool := pool || jsonb_build_array(jsonb_build_object('key','dice:shared','kind','dice','id','shared','target',3,'basePoints',20));
  select e.value into current_module from jsonb_array_elements(pool) e
  where e.value->>'kind'='know_me' order by random() limit 1;
  if current_module is null then current_module := public.remote_chain_reaction_pick_module_v2(pool,'[]'::jsonb,null); end if;

  delete from public.remote_night_game_secret_choices_v2 where session_id=s.id and game_id='chain_reaction';
  insert into public.remote_chain_reaction_pool_v2 as saved(session_id,modules,created_at,updated_at)
  values(s.id,pool,now(),now()) on conflict(session_id) do update set modules=excluded.modules,updated_at=now();
  next_state := jsonb_build_object(
    'version',1,'game','chain_reaction','phase','module_vote','chainLength',0,'multiplier',1.0,
    'currentModule',current_module,'completedModules','[]'::jsonb,'sharedRewardPool',0,
    'cashoutState',null,'attempt',0,'choiceLocks',jsonb_build_object('player1',false,'player2',false),
    'lastResult',null,'outcome',null,'executionConsent',false
  );
  insert into public.remote_night_game_runtime_v2 as runtime(session_id,game_id,status,current_turn,state,revision,started_at,completed_at)
  values(s.id,'chain_reaction','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set status='active',current_game='chain_reaction',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_chain_reaction_assets_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2; p public.remote_chain_reaction_pool_v2;
  my_slot text; other_slot text; choice_key text; mine boolean:=false; partner boolean:=false; allowed_modules jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2 where session_id=s.id and game_id='chain_reaction';
  select * into p from public.remote_chain_reaction_pool_v2 where session_id=s.id;
  if r.session_id is null or p.session_id is null then raise exception 'chain reaction not active'; end if;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid()); other_slot:=public.remote_v2_other_slot(my_slot);
  choice_key:=case when r.state->>'phase'='cashout'
    then format('chain:cashout:%s',coalesce((r.state->>'chainLength')::integer,0))
    else format('chain:module:%s:%s',coalesce((r.state->>'chainLength')::integer,0),coalesce((r.state->>'attempt')::integer,0)) end;
  select coalesce(bool_or(owner_slot=my_slot),false),coalesce(bool_or(owner_slot=other_slot),false)
  into mine,partner from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key;
  select coalesce(jsonb_agg(kind order by kind),'[]'::jsonb) into allowed_modules
  from (select distinct e.value->>'kind' kind from jsonb_array_elements(p.modules) e) q;
  return jsonb_build_object('sessionId',s.id,'mySlot',my_slot,'phase',r.state->>'phase',
    'myChoiceLocked',mine,'partnerChoiceLocked',partner,'allowedModuleKinds',allowed_modules);
end;
$$;

create or replace function public.remote_chain_reaction_module_vote_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_decision text,p_position_id integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2; p public.remote_chain_reaction_pool_v2;
  my_slot text; choice_key text; row_count integer; p1 text; p2 text; p1_position integer; p2_position integer; st jsonb; current_module jsonb;
  completed jsonb; next_module jsonb; chain_length integer; attempt integer; dice_roll integer:=null;
  success boolean; new_multiplier numeric; earned integer; new_reward integer;
begin
  if p_decision not in ('accept','change','soft_pass') then raise exception 'invalid chain module decision'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'chain_reaction' or r.status<>'active' or r.state->>'phase'<>'module_vote' then raise exception 'chain module vote not active'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into p from public.remote_chain_reaction_pool_v2 where session_id=s.id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid()); if my_slot is null then raise exception 'not a participant'; end if;
  chain_length:=coalesce((r.state->>'chainLength')::integer,0); attempt:=coalesce((r.state->>'attempt')::integer,0);
  choice_key:=format('chain:module:%s:%s',chain_length,attempt);
  current_module:=r.state->'currentModule';
  if current_module->>'kind'='position' and p_decision='accept' and (
    p_position_id is null or not exists(
      select 1 from jsonb_array_elements(current_module->'options') o where (o.value::text)::integer=p_position_id
    )
  ) then raise exception 'invalid chain position choice'; end if;
  if current_module->>'kind'<>'position' and p_position_id is not null then raise exception 'unexpected chain position choice'; end if;
  insert into public.remote_night_game_secret_choices_v2(session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at)
  values(s.id,'chain_reaction',choice_key,my_slot,auth.uid(),jsonb_build_object('decision',p_decision,'positionId',p_position_id),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'chain module decision already locked'; end if;
  st:=jsonb_set(r.state,array['choiceLocks',my_slot],'true'::jsonb,true);
  select count(*) into row_count from public.remote_night_game_secret_choices_v2 c
  where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key;
  if row_count<2 then update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id; return public.get_remote_game_runtime_v2(s.id); end if;
  select payload->>'decision',(payload->>'positionId')::integer into p1,p1_position from public.remote_night_game_secret_choices_v2 c where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key and c.owner_slot='player1';
  select payload->>'decision',(payload->>'positionId')::integer into p2,p2_position from public.remote_night_game_secret_choices_v2 c where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key and c.owner_slot='player2';
  current_module:=st->'currentModule';
  success:=p1='accept' and p2='accept' and (current_module->>'kind'<>'position' or p1_position=p2_position);
  if success and current_module->>'kind'='dice' then dice_roll:=1+floor(random()*6)::integer; success:=dice_roll>=coalesce((current_module->>'target')::integer,3); end if;
  if not success then
    completed:=coalesce(st->'completedModules','[]'::jsonb) || jsonb_build_array(current_module);
    next_module:=public.remote_chain_reaction_pick_module_v2(p.modules,completed,null);
    st:=jsonb_set(st,'{currentModule}',next_module,true); st:=jsonb_set(st,'{attempt}',to_jsonb(attempt+1),true);
    st:=jsonb_set(st,'{choiceLocks}',jsonb_build_object('player1',false,'player2',false),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object('type',case when dice_roll is not null then 'dice_retry' else 'replaced' end,'diceRoll',dice_roll,'penalty',0,'executionConsent',false),true);
  else
    if current_module->>'kind'='position' then
      current_module:=jsonb_build_object(
        'key','position:'||p1_position,'sourceKey',current_module->>'key','kind','position',
        'id',p1_position,'basePoints',coalesce((current_module->>'basePoints')::integer,20)
      );
    end if;
    chain_length:=chain_length+1; new_multiplier:=1+(chain_length*0.25); earned:=floor(20*new_multiplier)::integer;
    new_reward:=coalesce((st->>'sharedRewardPool')::integer,0)+earned;
    completed:=coalesce(st->'completedModules','[]'::jsonb) || jsonb_build_array(current_module);
    st:=jsonb_set(st,'{chainLength}',to_jsonb(chain_length),true); st:=jsonb_set(st,'{multiplier}',to_jsonb(new_multiplier),true);
    st:=jsonb_set(st,'{completedModules}',completed,true); st:=jsonb_set(st,'{sharedRewardPool}',to_jsonb(new_reward),true);
    st:=jsonb_set(st,'{currentModule}','null'::jsonb,true); st:=jsonb_set(st,'{phase}',to_jsonb('cashout'::text),true);
    st:=jsonb_set(st,'{cashoutState}',jsonb_build_object('status','pending','maxReached',chain_length>=5),true);
    st:=jsonb_set(st,'{choiceLocks}',jsonb_build_object('player1',false,'player2',false),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object('type','completed','earned',earned,'diceRoll',dice_roll,'executionConsent',false),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_chain_reaction_cashout_vote_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice text,p_next_module text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2; p public.remote_chain_reaction_pool_v2;
  my_slot text; choice_key text; row_count integer; p1_choice text; p2_choice text; p1_next text; p2_next text;
  st jsonb; preferred text[]; next_module jsonb; chain_length integer; reward integer; outcome jsonb;
  break_chain boolean; cash_out boolean;
begin
  if p_choice not in ('continue','cash_out','break_chain') then raise exception 'invalid chain cashout choice'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'chain_reaction' or r.status<>'active' or r.state->>'phase'<>'cashout' then raise exception 'chain cashout vote not active'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into p from public.remote_chain_reaction_pool_v2 where session_id=s.id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid()); if my_slot is null then raise exception 'not a participant'; end if;
  if p_choice='continue' and (p_next_module is null or not exists(select 1 from jsonb_array_elements(p.modules) e where e.value->>'kind'=p_next_module))
  then raise exception 'invalid next chain module'; end if;
  chain_length:=coalesce((r.state->>'chainLength')::integer,0); choice_key:=format('chain:cashout:%s',chain_length);
  insert into public.remote_night_game_secret_choices_v2(session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at)
  values(s.id,'chain_reaction',choice_key,my_slot,auth.uid(),jsonb_build_object('choice',p_choice,'nextModule',p_next_module),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'chain cashout choice already locked'; end if;
  st:=jsonb_set(r.state,array['choiceLocks',my_slot],'true'::jsonb,true);
  select count(*) into row_count from public.remote_night_game_secret_choices_v2 c where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key;
  if row_count<2 then update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id; return public.get_remote_game_runtime_v2(s.id); end if;
  select payload->>'choice',payload->>'nextModule' into p1_choice,p1_next from public.remote_night_game_secret_choices_v2 c where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key and c.owner_slot='player1';
  select payload->>'choice',payload->>'nextModule' into p2_choice,p2_next from public.remote_night_game_secret_choices_v2 c where c.session_id=s.id and c.game_id='chain_reaction' and c.choice_key=choice_key and c.owner_slot='player2';
  reward:=coalesce((st->>'sharedRewardPool')::integer,0);
  break_chain:=p1_choice='break_chain' and p2_choice='break_chain';
  cash_out:=chain_length>=5 or p1_choice<>'continue' or p2_choice<>'continue';
  if break_chain or cash_out then
    outcome:=jsonb_build_object('type','cooperative','reason',case when break_chain then 'joint_break' else 'cash_out' end,
      'chainLength',chain_length,'multiplier',(st->>'multiplier')::numeric,'sharedReward',case when break_chain then 0 else reward end,
      'completedModules',st->'completedModules','executionConsent',false);
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true); st:=jsonb_set(st,'{outcome}',outcome,true);
    st:=jsonb_set(st,'{cashoutState}',jsonb_build_object('status',case when break_chain then 'broken' else 'cashed_out' end,'executionConsent',false),true);
  else
    preferred:=array(select distinct x from unnest(array[p1_next,p2_next]) x where x is not null);
    next_module:=public.remote_chain_reaction_pick_module_v2(p.modules,coalesce(st->'completedModules','[]'::jsonb),preferred);
    st:=jsonb_set(st,'{phase}',to_jsonb('module_vote'::text),true); st:=jsonb_set(st,'{currentModule}',next_module,true);
    st:=jsonb_set(st,'{attempt}',to_jsonb(0),true); st:=jsonb_set(st,'{choiceLocks}',jsonb_build_object('player1',false,'player2',false),true);
    st:=jsonb_set(st,'{cashoutState}',jsonb_build_object('status','continued','selectedModule',next_module->>'kind','executionConsent',false),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,status=case when st->>'phase'='complete' then 'completed' else 'active' end,
    revision=revision+1,completed_at=case when st->>'phase'='complete' then now() else null end where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_chain_reaction_v2(uuid,bigint,jsonb,jsonb) from public;
revoke execute on function public.get_remote_chain_reaction_assets_v2(uuid) from public;
revoke execute on function public.remote_chain_reaction_module_vote_v2(uuid,bigint,text,integer) from public;
revoke execute on function public.remote_chain_reaction_cashout_vote_v2(uuid,bigint,text,text) from public;
grant execute on function public.start_locked_remote_chain_reaction_v2(uuid,bigint,jsonb,jsonb) to authenticated;
grant execute on function public.get_remote_chain_reaction_assets_v2(uuid) to authenticated;
grant execute on function public.remote_chain_reaction_module_vote_v2(uuid,bigint,text,integer) to authenticated;
grant execute on function public.remote_chain_reaction_cashout_vote_v2(uuid,bigint,text,text) to authenticated;
