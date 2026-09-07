-- R23: Midnight Heist on Remote Session V2.
-- Four asymmetric mission stages with alternating private Guide and Operative roles.
-- Puzzle answers stay server-only; public runtime records aggregate results only.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads','the_vault','midnight_heist'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads','the_vault','midnight_heist'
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
      'double_or_nothing','crossroads','the_vault','midnight_heist'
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
  result text[] := array['board','dice_duel','double_or_nothing','crossroads','the_vault','midnight_heist']::text[];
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
    'double_or_nothing','crossroads','the_vault','midnight_heist'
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
    'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads','the_vault','midnight_heist'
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
    'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads','the_vault','midnight_heist'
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



create table if not exists public.remote_midnight_heist_secrets_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  stage integer not null check (stage between 1 and 4),
  puzzle_id text not null,
  answer text not null,
  clue_ar text not null,
  clue_en text not null,
  options jsonb not null check (jsonb_typeof(options)='array'),
  first_guide_slot text not null check (first_guide_slot in ('player1','player2')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_midnight_heist_secrets_v2 enable row level security;
revoke all on table public.remote_midnight_heist_secrets_v2 from public;
revoke all on table public.remote_midnight_heist_secrets_v2 from anon;
revoke all on table public.remote_midnight_heist_secrets_v2 from authenticated;

create or replace function public.remote_midnight_heist_build_puzzle_v2(p_stage integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  pick integer;
  code text;
begin
  if p_stage not between 1 and 4 then raise exception 'invalid heist stage'; end if;
  pick:=public.remote_game_rng_int_v2(1,3);
  if p_stage=1 then
    return case pick
      when 1 then jsonb_build_object('id','route_roof','answer','roof','clueAr','الكاميرات الأرضية متقاطعة؛ نقطة العمى الوحيدة فوقكم.','clueEn','Ground cameras overlap; the only blind spot is above you.','options',jsonb_build_array('roof','alley','tunnel'))
      when 2 then jsonb_build_object('id','route_alley','answer','alley','clueAr','المدخل والسطح تحت المراقبة؛ الممر الضيق خالٍ.','clueEn','The entrance and roof are watched; the narrow passage is clear.','options',jsonb_build_array('roof','alley','tunnel'))
      else jsonb_build_object('id','route_tunnel','answer','tunnel','clueAr','كل الطرق مكشوفة ما عدا المسار الموجود تحت الشارع.','clueEn','Every route is exposed except the path beneath the street.','options',jsonb_build_array('roof','alley','tunnel'))
    end;
  elsif p_stage=2 then
    return case pick
      when 1 then jsonb_build_object('id','signal_moon','answer','moon','clueAr','إشارة الليلة هي الشيء الذي يضيء السماء بعد الغروب.','clueEn','Tonight''s signal is the light that hangs in the sky after sunset.','options',jsonb_build_array('moon','ember','echo'))
      when 2 then jsonb_build_object('id','signal_ember','answer','ember','clueAr','إشارة الليلة هي آخر ضوء دافئ يبقى بعد هدوء النار.','clueEn','Tonight''s signal is the last warm glow after the fire settles.','options',jsonb_build_array('moon','ember','echo'))
      else jsonb_build_object('id','signal_echo','answer','echo','clueAr','إشارة الليلة صوت يعود إليك من غير متكلم جديد.','clueEn','Tonight''s signal is a sound that returns without a new speaker.','options',jsonb_build_array('moon','ember','echo'))
    end;
  elsif p_stage=3 then
    code:=public.remote_game_rng_int_v2(1,4)::text||public.remote_game_rng_int_v2(1,4)::text||public.remote_game_rng_int_v2(1,4)::text||public.remote_game_rng_int_v2(1,4)::text;
    return jsonb_build_object('id','laser_'||code,'answer',code,'clueAr','تسلسل شبكة الليزر: '||code,'clueEn','Laser-grid sequence: '||code,'options','[]'::jsonb);
  end if;
  return case pick
    when 1 then jsonb_build_object('id','exit_bridge','answer','bridge','clueAr','قارب النهر متوقف والسوق مزدحم؛ نقطة الخروج فوق الماء.','clueEn','The river boat is stalled and the market is crowded; extraction is above the water.','options',jsonb_build_array('bridge','river','market'))
    when 2 then jsonb_build_object('id','exit_river','answer','river','clueAr','الجسر مراقب والسوق مغلق؛ نقطة الخروج تتحرك مع التيار.','clueEn','The bridge is watched and the market is closed; extraction moves with the current.','options',jsonb_build_array('bridge','river','market'))
    else jsonb_build_object('id','exit_market','answer','market','clueAr','الجسر والنهر تحت المراقبة؛ اختفوا وسط الحشود.','clueEn','The bridge and river are watched; disappear into the crowd.','options',jsonb_build_array('bridge','river','market'))
  end;
end;
$$;

revoke execute on function public.remote_midnight_heist_build_puzzle_v2(integer) from public;
revoke execute on function public.remote_midnight_heist_build_puzzle_v2(integer) from anon;
revoke execute on function public.remote_midnight_heist_build_puzzle_v2(integer) from authenticated;

create or replace function public.start_locked_remote_midnight_heist_v2(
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
  puzzle jsonb;
  first_guide text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision<>p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase<>'game_selected' then raise exception 'game is not jointly confirmed'; end if;
  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game<>'midnight_heist'
     or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'midnight heist not jointly confirmed'; end if;

  first_guide:=case public.remote_game_rng_int_v2(1,2) when 1 then 'player1' else 'player2' end;
  puzzle:=public.remote_midnight_heist_build_puzzle_v2(1);
  insert into public.remote_midnight_heist_secrets_v2 as saved(
    session_id,stage,puzzle_id,answer,clue_ar,clue_en,options,first_guide_slot,created_at,updated_at
  ) values(
    s.id,1,puzzle->>'id',puzzle->>'answer',puzzle->>'clueAr',puzzle->>'clueEn',puzzle->'options',first_guide,now(),now()
  ) on conflict(session_id) do update set
    stage=1,puzzle_id=excluded.puzzle_id,answer=excluded.answer,clue_ar=excluded.clue_ar,
    clue_en=excluded.clue_en,options=excluded.options,first_guide_slot=excluded.first_guide_slot,updated_at=now();
  delete from public.remote_night_game_secret_choices_v2 where session_id=s.id and game_id='midnight_heist';

  next_state:=jsonb_build_object(
    'version',1,'game','midnight_heist','phase','mission','stage',1,'attempt',1,
    'firstGuideSlot',first_guide,'teamScore',0,'journey','[]'::jsonb,'lastResult',null,'outcome',null,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
  );
  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(s.id,'midnight_heist','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set
    game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set
    status='active',current_game='midnight_heist',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_midnight_heist_private_status_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  saved public.remote_midnight_heist_secrets_v2;
  my_slot text;
  guide_slot text;
  operative_slot text;
  stage_number integer;
  attempt_number integer;
  role_kind text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2 where session_id=s.id and game_id='midnight_heist';
  if r.session_id is null then raise exception 'midnight heist not active'; end if;
  select * into saved from public.remote_midnight_heist_secrets_v2 where session_id=s.id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  stage_number:=coalesce((r.state->>'stage')::integer,4);
  attempt_number:=coalesce((r.state->>'attempt')::integer,1);
  guide_slot:=case
    when mod(stage_number,2)=1 then coalesce(saved.first_guide_slot,r.state->>'firstGuideSlot')
    else public.remote_v2_other_slot(coalesce(saved.first_guide_slot,r.state->>'firstGuideSlot'))
  end;
  operative_slot:=public.remote_v2_other_slot(guide_slot);
  role_kind:=case when r.status='completed' then 'complete' when my_slot=guide_slot then 'guide' else 'operative' end;
  return jsonb_build_object(
    'stage',stage_number,'attempt',attempt_number,'role',role_kind,
    'guideSlot',case when r.status='completed' then null else guide_slot end,
    'operativeSlot',case when r.status='completed' then null else operative_slot end,
    'inputKind',case when stage_number=3 then 'code' else 'choice' end,
    'clue',case when role_kind='guide' and saved.session_id is not null then jsonb_build_object('ar',saved.clue_ar,'en',saved.clue_en) else null end,
    'options',case when role_kind='operative' and saved.session_id is not null then saved.options else '[]'::jsonb end,
    'canSubmit',role_kind='operative','hiddenAnswerExposed',false
  );
end;
$$;

create or replace function public.remote_midnight_heist_submit_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_answer text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  saved public.remote_midnight_heist_secrets_v2;
  st jsonb;
  puzzle jsonb;
  my_slot text;
  guide_slot text;
  operative_slot text;
  stage_number integer;
  attempt_number integer;
  score_number integer;
  journey jsonb;
  outcome jsonb;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'midnight_heist' or r.status<>'active' then raise exception 'midnight heist not active'; end if;
  if r.state->>'phase'<>'mission' then raise exception 'midnight heist mission is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into saved from public.remote_midnight_heist_secrets_v2 where session_id=s.id for update;
  if saved.session_id is null then raise exception 'midnight heist secret missing'; end if;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  stage_number:=coalesce((r.state->>'stage')::integer,1);
  guide_slot:=case when mod(stage_number,2)=1 then saved.first_guide_slot else public.remote_v2_other_slot(saved.first_guide_slot) end;
  operative_slot:=public.remote_v2_other_slot(guide_slot);
  if my_slot<>operative_slot then raise exception 'only the operative can submit'; end if;
  if p_answer is null or char_length(p_answer) not between 1 and 32 then raise exception 'invalid heist answer'; end if;
  if stage_number=3 and p_answer !~ '^[1-4]{4}$' then raise exception 'invalid heist code'; end if;
  if stage_number<>3 and not (saved.options ? p_answer) then raise exception 'invalid heist choice'; end if;

  st:=r.state;
  attempt_number:=coalesce((st->>'attempt')::integer,1);
  score_number:=coalesce((st->>'teamScore')::integer,0);
  if p_answer=saved.answer then
    score_number:=score_number+100;
    journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
      'stage',stage_number,'result','solved','attempt',attempt_number,'points',100,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
    ));
    st:=jsonb_set(st,'{teamScore}',to_jsonb(score_number),true);
    st:=jsonb_set(st,'{journey}',journey,true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object('stage',stage_number,'result','solved','points',100),true);
    if stage_number<4 then
      puzzle:=public.remote_midnight_heist_build_puzzle_v2(stage_number+1);
      update public.remote_midnight_heist_secrets_v2 set
        stage=stage_number+1,puzzle_id=puzzle->>'id',answer=puzzle->>'answer',clue_ar=puzzle->>'clueAr',
        clue_en=puzzle->>'clueEn',options=puzzle->'options',updated_at=now() where session_id=s.id;
      st:=jsonb_set(st,'{stage}',to_jsonb(stage_number+1),true);
      st:=jsonb_set(st,'{attempt}',to_jsonb(1),true);
      update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
      return public.get_remote_game_runtime_v2(s.id);
    end if;
    outcome:=jsonb_build_object(
      'type','cooperative','reason','mission_complete','teamScore',score_number,'stages',journey,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
    );
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
    delete from public.remote_midnight_heist_secrets_v2 where session_id=s.id;
    perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
  else
    st:=jsonb_set(st,'{attempt}',to_jsonb(attempt_number+1),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'stage',stage_number,'result','retry','points',0,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
    ),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  end if;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_midnight_heist_consent_action_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_outcome text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  saved public.remote_midnight_heist_secrets_v2;
  st jsonb;
  puzzle jsonb;
  my_slot text;
  stage_number integer;
  attempt_number integer;
  score_number integer;
  journey jsonb;
  outcome jsonb;
begin
  if p_outcome is null or p_outcome not in ('change','soft_pass') then raise exception 'invalid consent outcome'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'midnight_heist' or r.status<>'active' then raise exception 'midnight heist not active'; end if;
  if r.state->>'phase'<>'mission' then raise exception 'midnight heist mission is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into saved from public.remote_midnight_heist_secrets_v2 where session_id=s.id for update;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  stage_number:=coalesce((r.state->>'stage')::integer,1);
  attempt_number:=coalesce((r.state->>'attempt')::integer,1);
  score_number:=coalesce((r.state->>'teamScore')::integer,0);
  st:=r.state;
  if p_outcome='change' then
    puzzle:=public.remote_midnight_heist_build_puzzle_v2(stage_number);
    update public.remote_midnight_heist_secrets_v2 set
      puzzle_id=puzzle->>'id',answer=puzzle->>'answer',clue_ar=puzzle->>'clueAr',clue_en=puzzle->>'clueEn',
      options=puzzle->'options',updated_at=now() where session_id=s.id;
    st:=jsonb_set(st,'{attempt}',to_jsonb(attempt_number+1),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'stage',stage_number,'result','changed','points',0,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
    ),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;

  journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
    'stage',stage_number,'result','soft_pass','attempt',attempt_number,'points',0,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
  ));
  st:=jsonb_set(st,'{journey}',journey,true);
  st:=jsonb_set(st,'{lastResult}',jsonb_build_object('stage',stage_number,'result','soft_pass','points',0),true);
  if stage_number<4 then
    puzzle:=public.remote_midnight_heist_build_puzzle_v2(stage_number+1);
    update public.remote_midnight_heist_secrets_v2 set
      stage=stage_number+1,puzzle_id=puzzle->>'id',answer=puzzle->>'answer',clue_ar=puzzle->>'clueAr',
      clue_en=puzzle->>'clueEn',options=puzzle->'options',updated_at=now() where session_id=s.id;
    st:=jsonb_set(st,'{stage}',to_jsonb(stage_number+1),true);
    st:=jsonb_set(st,'{attempt}',to_jsonb(1),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;
  outcome:=jsonb_build_object(
    'type','cooperative','reason','mission_complete','teamScore',score_number,'stages',journey,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false,'hiddenAnswerExposed',false
  );
  st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
  st:=jsonb_set(st,'{outcome}',outcome,true);
  update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
  delete from public.remote_midnight_heist_secrets_v2 where session_id=s.id;
  perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_midnight_heist_v2(uuid,bigint) from public;
revoke execute on function public.get_remote_midnight_heist_private_status_v2(uuid) from public;
revoke execute on function public.remote_midnight_heist_submit_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_midnight_heist_consent_action_v2(uuid,bigint,text) from public;

grant execute on function public.start_locked_remote_midnight_heist_v2(uuid,bigint) to authenticated;
grant execute on function public.get_remote_midnight_heist_private_status_v2(uuid) to authenticated;
grant execute on function public.remote_midnight_heist_submit_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_midnight_heist_consent_action_v2(uuid,bigint,text) to authenticated;
