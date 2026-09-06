-- R21: Crossroads on Remote Session V2.
-- Five cooperative narrative chapters with private, immutable choices.
-- Only an aggregate result is exposed; individual payloads are discarded after resolution.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads'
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
      'double_or_nothing','crossroads'
    )
  );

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
  result text[] := array['board','dice_duel','double_or_nothing','crossroads']::text[];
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
    'double_or_nothing','crossroads'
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

-- Specialized games must never bypass their validation through generic choices.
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
    'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads'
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
    'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads'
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

create or replace function public.start_locked_remote_crossroads_v2(
  p_session_id uuid,p_expected_session_revision bigint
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
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision<>p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase<>'game_selected' then raise exception 'game is not jointly confirmed'; end if;
  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game<>'crossroads'
     or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'crossroads not jointly confirmed'; end if;

  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads';
  next_state := jsonb_build_object(
    'version',1,'game','crossroads','phase','choice','turn',null,
    'chapter',1,'maxChapters',5,'harmony',0,'journey','[]'::jsonb,'lastResult',null,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  );
  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(s.id,'crossroads','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set
    game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set
    status='active',current_game='crossroads',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_crossroads_choice_status_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  my_slot text; partner_slot text; v_choice_key text;
  my_locked boolean := false; partner_locked boolean := false;
  both_locked boolean := false; is_resolved boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2
  where session_id=s.id and game_id='crossroads';
  if r.session_id is null then raise exception 'crossroads not active'; end if;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  partner_slot:=public.remote_v2_other_slot(my_slot);
  v_choice_key:='crossroad:'||coalesce((r.state->>'chapter')::integer,1)::text;
  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=partner_slot),false),
    count(*)=2,
    coalesce(bool_and(revealed_at is not null),false)
  into my_locked,partner_locked,both_locked,is_resolved
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads' and choice_key=v_choice_key;
  is_resolved:=r.state->>'phase'<>'choice';
  return jsonb_build_object(
    'choiceKey',v_choice_key,'chapter',coalesce((r.state->>'chapter')::integer,1),
    'myLocked',my_locked,'partnerLocked',partner_locked,'bothLocked',both_locked,'resolved',is_resolved
  );
end;
$$;

create or replace function public.remote_crossroads_submit_choice_v2(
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
  st jsonb; my_slot text; v_choice_key text; p1 jsonb; p2 jsonb;
  choice_p1 text; choice_p2 text; result_kind text; route_kind text;
  chapter_number integer; harmony_score integer; locked_count integer;
  next_turn text; journey jsonb; outcome jsonb;
begin
  if p_choice is null or p_choice not in ('path_a','path_b','soft_pass') then raise exception 'invalid crossroads choice'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'crossroads' or r.status<>'active' then raise exception 'crossroads not active'; end if;
  if r.state->>'phase'<>'choice' then raise exception 'crossroads choice is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  chapter_number:=coalesce((r.state->>'chapter')::integer,1);
  v_choice_key:='crossroad:'||chapter_number::text;
  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(s.id,'crossroads',v_choice_key,my_slot,auth.uid(),jsonb_build_object('choice',p_choice),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'crossroads choice already locked'; end if;
  select count(*) into locked_count from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads' and choice_key=v_choice_key;
  if locked_count<2 then
    update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=s.id;
    return public.get_remote_crossroads_choice_status_v2(s.id);
  end if;

  select payload into p1 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads' and choice_key=v_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads' and choice_key=v_choice_key and owner_slot='player2';
  choice_p1:=p1->>'choice'; choice_p2:=p2->>'choice';
  if choice_p1 not in ('path_a','path_b','soft_pass') or choice_p2 not in ('path_a','path_b','soft_pass') then raise exception 'invalid locked crossroads choice'; end if;
  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads' and choice_key=v_choice_key;

  if choice_p1='soft_pass' or choice_p2='soft_pass' then
    result_kind:='soft_pass'; route_kind:='bridge';
  elsif choice_p1=choice_p2 then
    result_kind:='aligned'; route_kind:=choice_p1;
  else
    result_kind:='bridge'; route_kind:='bridge';
  end if;
  st:=r.state;
  harmony_score:=coalesce((st->>'harmony')::integer,0)+case when result_kind='aligned' then 1 else 0 end;
  journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
    'chapter',chapter_number,'result',result_kind,'route',route_kind,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  ));
  st:=jsonb_set(st,'{harmony}',to_jsonb(harmony_score),true);
  st:=jsonb_set(st,'{journey}',journey,true);
  st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
    'chapter',chapter_number,'result',result_kind,'route',route_kind,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  ),true);

  if chapter_number>=5 then
    outcome:=jsonb_build_object(
      'type','cooperative','reason','crossroads_complete','harmony',harmony_score,
      'journey',journey,'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    );
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
    st:=jsonb_set(st,'{turn}','null'::jsonb,true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
    perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
  else
    next_turn:=case when chapter_number%2=1 then 'player1' else 'player2' end;
    st:=jsonb_set(st,'{phase}',to_jsonb('chapter_result'::text),true);
    st:=jsonb_set(st,'{turn}',to_jsonb(next_turn),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=next_turn,revision=revision+1 where session_id=s.id;
  end if;
  return public.get_remote_crossroads_choice_status_v2(s.id);
end;
$$;

create or replace function public.remote_crossroads_change_scene_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; chapter_number integer; v_choice_key text; next_turn text;
  journey jsonb; harmony_score integer; outcome jsonb;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'crossroads' or r.status<>'active' then raise exception 'crossroads not active'; end if;
  if r.state->>'phase'<>'choice' then raise exception 'crossroads choice is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  chapter_number:=coalesce((r.state->>'chapter')::integer,1);
  v_choice_key:='crossroad:'||chapter_number::text;
  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='crossroads' and choice_key=v_choice_key;
  st:=r.state; harmony_score:=coalesce((st->>'harmony')::integer,0);
  journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
    'chapter',chapter_number,'result','changed','route','bridge',
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  ));
  st:=jsonb_set(st,'{journey}',journey,true);
  st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
    'chapter',chapter_number,'result','changed','route','bridge',
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  ),true);
  if chapter_number>=5 then
    outcome:=jsonb_build_object(
      'type','cooperative','reason','crossroads_complete','harmony',harmony_score,
      'journey',journey,'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    );
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
    st:=jsonb_set(st,'{turn}','null'::jsonb,true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
    perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
  else
    next_turn:=case when chapter_number%2=1 then 'player1' else 'player2' end;
    st:=jsonb_set(st,'{phase}',to_jsonb('chapter_result'::text),true);
    st:=jsonb_set(st,'{turn}',to_jsonb(next_turn),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=next_turn,revision=revision+1 where session_id=s.id;
  end if;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_crossroads_next_chapter_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; chapter_number integer;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'crossroads' or r.status<>'active' then raise exception 'crossroads not active'; end if;
  if r.state->>'phase'<>'chapter_result' then raise exception 'crossroads result not ready'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null or r.current_turn<>my_slot then raise exception 'not your crossroads turn'; end if;
  chapter_number:=coalesce((r.state->>'chapter')::integer,1)+1;
  if chapter_number>5 then raise exception 'crossroads already complete'; end if;
  st:=r.state;
  st:=jsonb_set(st,'{chapter}',to_jsonb(chapter_number),true);
  st:=jsonb_set(st,'{phase}',to_jsonb('choice'::text),true);
  st:=jsonb_set(st,'{turn}','null'::jsonb,true);
  st:=jsonb_set(st,'{lastResult}','null'::jsonb,true);
  update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_crossroads_v2(uuid,bigint) from public;
revoke execute on function public.get_remote_crossroads_choice_status_v2(uuid) from public;
revoke execute on function public.remote_crossroads_submit_choice_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_crossroads_change_scene_v2(uuid,bigint) from public;
revoke execute on function public.remote_crossroads_next_chapter_v2(uuid,bigint) from public;

grant execute on function public.start_locked_remote_crossroads_v2(uuid,bigint) to authenticated;
grant execute on function public.get_remote_crossroads_choice_status_v2(uuid) to authenticated;
grant execute on function public.remote_crossroads_submit_choice_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_crossroads_change_scene_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_crossroads_next_chapter_v2(uuid,bigint) to authenticated;
