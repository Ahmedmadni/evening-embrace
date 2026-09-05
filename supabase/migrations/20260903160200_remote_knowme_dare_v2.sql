-- R8B: move Know Me + Dare onto the friend-based Remote Session V2 runtime.
-- Truth remains intentionally gated for R9. Legacy couple-based engines stay intact.

-- Know Me answers stay outside the shared runtime until the guess is submitted.
create table if not exists public.remote_night_private_game_data_v2 (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.remote_night_sessions_v2(id) on delete cascade,
  round_id text not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_slot text not null check (owner_slot in ('player1','player2')),
  payload jsonb not null,
  revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(session_id,round_id)
);

alter table public.remote_night_private_game_data_v2 enable row level security;
revoke all on table public.remote_night_private_game_data_v2 from anon;
revoke all on table public.remote_night_private_game_data_v2 from authenticated;

drop trigger if exists remote_night_private_game_data_v2_set_updated_at
  on public.remote_night_private_game_data_v2;
create trigger remote_night_private_game_data_v2_set_updated_at
  before update on public.remote_night_private_game_data_v2
  for each row execute function public.set_updated_at();

create or replace function public.remote_question_intensity_v2(p_question_id text)
returns integer
language sql
immutable
as $$
  select case
    when p_question_id ~ '^rom_(free|pref|tot)_' then 1
    when p_question_id ~ '^hot_(free|pref|tot)_' then 2
    when p_question_id ~ '^ah_(free|pref|tot)_' then 3
    else null
  end;
$$;

create or replace function public.remote_question_type_v2(p_question_id text)
returns text
language sql
immutable
as $$
  select case
    when p_question_id ~ '_(free)_' then 'free_answer'
    when p_question_id ~ '_(pref)_' then 'preference_choice'
    when p_question_id ~ '_(tot)_' then 'this_or_that'
    else null
  end;
$$;

create or replace function public.remote_dare_intensity_v2(p_dare_id text)
returns integer
language sql
immutable
as $$
  select case
    when p_dare_id ~ '^dare_r[0-9]+$' then 1
    when p_dare_id ~ '^dare_h[0-9]+$' then 2
    when p_dare_id ~ '^dare_a[0-9]+$' then 3
    when p_dare_id = 'dare_c1' then 1
    when p_dare_id = 'dare_c2' then 2
    when p_dare_id = 'dare_c3' then 3
    else null
  end;
$$;

create or replace function public.remote_level_allows_intensity_v2(
  p_level text,
  p_intensity integer
)
returns boolean
language sql
immutable
as $$
  select case p_level
    when 'romantic' then p_intensity = 1
    when 'hot' then p_intensity in (1,2)
    when 'after_hours' then p_intensity in (1,2,3)
    else false
  end;
$$;

revoke execute on function public.remote_question_intensity_v2(text) from public;
revoke execute on function public.remote_question_type_v2(text) from public;
revoke execute on function public.remote_dare_intensity_v2(text) from public;
revoke execute on function public.remote_level_allows_intensity_v2(text,integer) from public;

-- Specialized start path for the two R8B engines. R8A games continue using
-- start_locked_remote_game_v2, so the already-live Board/Positions/Commands/Mixed
-- surface is not rewritten by this migration.
create or replace function public.start_locked_remote_know_dare_v2(
  p_session_id uuid,
  p_expected_session_revision bigint,
  p_target_count integer default 5
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  game_id text;
  effective_level text;
  mutual_ids jsonb;
  next_state jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_target_count not in (3,5,7,10) then raise exception 'invalid target count'; end if;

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

  if l.session_id is null or l.locked_game is null
     or not l.player1_confirmed or not l.player2_confirmed then
    raise exception 'game is not jointly confirmed';
  end if;

  game_id := l.locked_game;
  if game_id not in ('know_me','dare') then raise exception 'R8B game not selected'; end if;

  effective_level := coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic');
  if effective_level not in ('romantic','hot','after_hours') then
    raise exception 'invalid effective level';
  end if;
  mutual_ids := coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb);

  if game_id='know_me' then
    next_state := jsonb_build_object(
      'version',1,'game','know_me','targetCount',p_target_count,
      'completedRounds',0,'scoreP1',0,'scoreP2',0,
      'effectiveLevel',effective_level,'mutualIds',mutual_ids,
      'usedQuestionIds','[]'::jsonb,'round',null
    );
  else
    if not exists (
      select 1 from jsonb_array_elements_text(mutual_ids) m
      where m.value in ('light_dares','bold_dares')
    ) then raise exception 'dare not allowed by mutual preferences'; end if;

    next_state := jsonb_build_object(
      'version',1,'game','dare','targetCount',p_target_count,
      'completedRounds',0,'scoreP1',0,'scoreP2',0,
      'effectiveLevel',effective_level,'mutualIds',mutual_ids,
      'usedDareIds','[]'::jsonb,'round',null
    );
  end if;

  insert into public.remote_night_game_runtime_v2(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(
    s.id,game_id,'active','player1',next_state,0,now(),null
  )
  on conflict(session_id) do update set
    game_id=excluded.game_id,
    status='active',
    current_turn='player1',
    state=excluded.state,
    revision=public.remote_night_game_runtime_v2.revision+1,
    started_at=now(),
    completed_at=null;

  -- Keep the same /friends runtime shell contract introduced by R8A.
  update public.remote_night_sessions_v2
  set status='active',current_game=game_id,phase='game_selected',
      revision=revision+1,started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

-- --------------------------------------------------------------- KNOW ME

create or replace function public.remote_know_me_start_round_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_question_id text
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
  answering_slot text;
  guessing_slot text;
  intensity integer;
  question_type text;
  round_id text := gen_random_uuid()::text;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'know_me' or r.status <> 'active' then raise exception 'know me not active'; end if;
  st := r.state;
  if st->'round' is not null and jsonb_typeof(st->'round') <> 'null' then
    raise exception 'know me round already active';
  end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if r.current_turn <> my_slot then raise exception 'not your turn'; end if;

  intensity := public.remote_question_intensity_v2(p_question_id);
  question_type := public.remote_question_type_v2(p_question_id);
  if intensity is null or question_type is null then raise exception 'invalid question id'; end if;
  if not public.remote_level_allows_intensity_v2(st->>'effectiveLevel',intensity) then
    raise exception 'question exceeds mutual level';
  end if;
  if exists (
    select 1 from jsonb_array_elements_text(coalesce(st->'usedQuestionIds','[]'::jsonb)) u
    where u.value=p_question_id
  ) then raise exception 'question already used'; end if;

  answering_slot := r.current_turn;
  guessing_slot := public.remote_v2_other_slot(answering_slot);

  st := jsonb_set(st,'{round}',jsonb_build_object(
    'roundId',round_id,'status','answering',
    'answeringSlot',answering_slot,'guessingSlot',guessing_slot,
    'questionId',p_question_id,'questionType',question_type,
    'generatedOptions','[]'::jsonb,'guess',null,'answer',null,'result',null
  ),true);

  update public.remote_night_game_runtime_v2
  set state=st,current_turn=answering_slot,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_know_me_submit_answer_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_round_id text,
  p_answer text,
  p_generated_options jsonb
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
  answering_slot text;
  guessing_slot text;
begin
  if char_length(btrim(coalesce(p_answer,''))) not between 1 and 240 then
    raise exception 'invalid answer';
  end if;
  if p_generated_options is null or jsonb_typeof(p_generated_options) <> 'array'
     or jsonb_array_length(p_generated_options) not between 2 and 8 then
    raise exception 'invalid guess options';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_generated_options) o
    where jsonb_typeof(o) <> 'string'
  ) then raise exception 'invalid guess options'; end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'know_me' or r.status <> 'active' then raise exception 'know me not active'; end if;
  st := r.state;
  if st #>> '{round,roundId}' <> p_round_id or st #>> '{round,status}' <> 'answering' then
    raise exception 'round not in answering phase';
  end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  answering_slot := st #>> '{round,answeringSlot}';
  guessing_slot := st #>> '{round,guessingSlot}';
  if my_slot <> answering_slot then raise exception 'not the answering player'; end if;

  insert into public.remote_night_private_game_data_v2(
    session_id,round_id,owner_user_id,owner_slot,payload,revealed
  ) values(
    s.id,p_round_id,auth.uid(),answering_slot,
    jsonb_build_object('answer',btrim(p_answer)),false
  )
  on conflict(session_id,round_id) do update set
    payload=excluded.payload,owner_user_id=excluded.owner_user_id,
    owner_slot=excluded.owner_slot,revealed=false
  where public.remote_night_private_game_data_v2.revealed=false;

  st := jsonb_set(st,'{round,status}',to_jsonb('waiting_guess'::text),true);
  st := jsonb_set(st,'{round,generatedOptions}',p_generated_options,true);
  st := jsonb_set(st,'{round,guessStartedAt}',to_jsonb(now()::text),true);

  update public.remote_night_game_runtime_v2
  set state=st,current_turn=guessing_slot,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_know_me_submit_guess_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_round_id text,
  p_guess text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  secret public.remote_night_private_game_data_v2;
  st jsonb;
  my_slot text;
  answering_slot text;
  guessing_slot text;
  question_type text;
  answer_text text;
  answer_norm text;
  guess_norm text;
  correct boolean;
  speed_bonus boolean := false;
  perfect_match boolean;
  guesser_points integer := 0;
  answerer_points integer := 0;
  score_p1 integer;
  score_p2 integer;
  guess_started timestamptz;
begin
  if char_length(btrim(coalesce(p_guess,''))) not between 1 and 240 then
    raise exception 'invalid guess';
  end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'know_me' or r.status <> 'active' then raise exception 'know me not active'; end if;
  st := r.state;
  if st #>> '{round,roundId}' <> p_round_id or st #>> '{round,status}' <> 'waiting_guess' then
    raise exception 'round not in guessing phase';
  end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  answering_slot := st #>> '{round,answeringSlot}';
  guessing_slot := st #>> '{round,guessingSlot}';
  if my_slot <> guessing_slot then raise exception 'not the guessing player'; end if;

  select * into secret
  from public.remote_night_private_game_data_v2
  where session_id=p_session_id and round_id=p_round_id
  for update;
  if secret.id is null then raise exception 'private answer missing'; end if;
  answer_text := secret.payload->>'answer';
  question_type := st #>> '{round,questionType}';

  if question_type='free_answer' then
    answer_norm := lower(regexp_replace(btrim(coalesce(answer_text,'')),'\s+',' ','g'));
    guess_norm := lower(regexp_replace(btrim(p_guess),'\s+',' ','g'));
    correct := answer_norm=guess_norm;
  else
    correct := p_guess=answer_text;
  end if;

  guess_started := nullif(st #>> '{round,guessStartedAt}','')::timestamptz;
  speed_bonus := correct and guess_started is not null
    and now() >= guess_started and now()-guess_started <= interval '5 seconds';
  perfect_match := correct and question_type <> 'free_answer';

  if correct then
    guesser_points := 40 + case when speed_bonus then 10 else 0 end
      + case when perfect_match then 10 else 0 end;
    answerer_points := case when perfect_match then 10 else 0 end;
  else
    answerer_points := 20;
  end if;

  score_p1 := coalesce((st->>'scoreP1')::integer,0);
  score_p2 := coalesce((st->>'scoreP2')::integer,0);
  if guessing_slot='player1' then score_p1 := score_p1+guesser_points; else score_p2 := score_p2+guesser_points; end if;
  if answering_slot='player1' then score_p1 := score_p1+answerer_points; else score_p2 := score_p2+answerer_points; end if;

  update public.remote_night_private_game_data_v2 set revealed=true where id=secret.id;

  st := jsonb_set(st,'{scoreP1}',to_jsonb(score_p1),true);
  st := jsonb_set(st,'{scoreP2}',to_jsonb(score_p2),true);
  st := jsonb_set(st,'{round,status}',to_jsonb('reveal'::text),true);
  st := jsonb_set(st,'{round,guess}',to_jsonb(btrim(p_guess)),true);
  st := jsonb_set(st,'{round,answer}',to_jsonb(answer_text),true);
  st := jsonb_set(st,'{round,result}',jsonb_build_object(
    'correct',correct,'speedBonus',speed_bonus,'perfectMatch',perfect_match,
    'guesserPoints',guesser_points,'answererPoints',answerer_points
  ),true);

  update public.remote_night_game_runtime_v2
  set state=st,current_turn=null,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_know_me_advance_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_round_id text,
  p_skip boolean default false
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
  question_id text;
  answering_slot text;
  guessing_slot text;
  completed_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'know_me' or r.status <> 'active' then raise exception 'know me not active'; end if;
  st := r.state;
  if st #>> '{round,roundId}' <> p_round_id then raise exception 'wrong know me round'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if public.remote_v2_slot_for_user(s,auth.uid()) is null then raise exception 'not a participant'; end if;

  if p_skip then
    if st #>> '{round,status}' not in ('answering','waiting_guess') then raise exception 'round cannot be skipped now'; end if;
  else
    if st #>> '{round,status}' <> 'reveal' then raise exception 'round not ready to advance'; end if;
  end if;

  question_id := st #>> '{round,questionId}';
  answering_slot := st #>> '{round,answeringSlot}';
  guessing_slot := st #>> '{round,guessingSlot}';
  completed_count := coalesce((st->>'completedRounds')::integer,0)+1;

  st := jsonb_set(st,'{completedRounds}',to_jsonb(completed_count),true);
  st := jsonb_set(st,'{usedQuestionIds}',coalesce(st->'usedQuestionIds','[]'::jsonb)||to_jsonb(array[question_id]),true);
  st := jsonb_set(st,'{lastRound}',jsonb_build_object(
    'questionId',question_id,'answeringSlot',answering_slot,'guessingSlot',guessing_slot,
    'skipped',coalesce(p_skip,false)
  ),true);
  st := jsonb_set(st,'{round}','null'::jsonb,true);

  if completed_count >= (st->>'targetCount')::integer then
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',current_turn=null,revision=revision+1,completed_at=now()
    where session_id=p_session_id;
  else
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=guessing_slot,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

-- ------------------------------------------------------------------ DARE

create or replace function public.remote_dare_draw_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_dare_id text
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
  intensity integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'dare' or r.status <> 'active' then raise exception 'dare not active'; end if;
  st := r.state;
  if st->'round' is not null and jsonb_typeof(st->'round') <> 'null' then raise exception 'finish current dare first'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if r.current_turn <> my_slot then raise exception 'not your turn'; end if;

  intensity := public.remote_dare_intensity_v2(p_dare_id);
  if intensity is null then raise exception 'invalid dare id'; end if;
  if not public.remote_level_allows_intensity_v2(st->>'effectiveLevel',intensity) then
    raise exception 'dare exceeds mutual level';
  end if;
  if p_dare_id ~ '^dare_c' and not exists (
    select 1 from jsonb_array_elements_text(coalesce(st->'mutualIds','[]'::jsonb)) m where m.value='winner_command'
  ) then raise exception 'command dare not mutually allowed'; end if;
  if exists (
    select 1 from jsonb_array_elements_text(coalesce(st->'usedDareIds','[]'::jsonb)) u where u.value=p_dare_id
  ) then raise exception 'dare already used'; end if;

  st := jsonb_set(st,'{round}',jsonb_build_object(
    'dareId',p_dare_id,'intensity',intensity,'targetSlot',r.current_turn,
    'status','revealed','redrawUsed',false
  ),true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_dare_redraw_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_dare_id text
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
  old_id text;
  intensity integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'dare' or r.status <> 'active' then raise exception 'dare not active'; end if;
  st := r.state;
  if st #>> '{round,status}' <> 'revealed' then raise exception 'no dare to redraw'; end if;
  if coalesce((st #>> '{round,redrawUsed}')::boolean,false) then raise exception 'redraw already used'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot <> st #>> '{round,targetSlot}' then raise exception 'not the target player'; end if;

  intensity := public.remote_dare_intensity_v2(p_dare_id);
  if intensity is null or not public.remote_level_allows_intensity_v2(st->>'effectiveLevel',intensity) then
    raise exception 'invalid dare redraw';
  end if;
  old_id := st #>> '{round,dareId}';
  if p_dare_id=old_id then raise exception 'same dare'; end if;
  if p_dare_id ~ '^dare_c' and not exists (
    select 1 from jsonb_array_elements_text(coalesce(st->'mutualIds','[]'::jsonb)) m where m.value='winner_command'
  ) then raise exception 'command dare not mutually allowed'; end if;
  if exists (
    select 1 from jsonb_array_elements_text(coalesce(st->'usedDareIds','[]'::jsonb)) u where u.value=p_dare_id
  ) then raise exception 'dare already used'; end if;

  st := jsonb_set(st,'{usedDareIds}',coalesce(st->'usedDareIds','[]'::jsonb)||to_jsonb(array[old_id]),true);
  st := jsonb_set(st,'{round}',jsonb_build_object(
    'dareId',p_dare_id,'intensity',intensity,'targetSlot',st #>> '{round,targetSlot}',
    'status','revealed','redrawUsed',true
  ),true);

  update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=p_session_id;
  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_dare_finish_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_completed boolean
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
  target_slot text;
  dare_id text;
  intensity integer;
  reward integer := 0;
  completed_count integer;
  score_p1 integer;
  score_p2 integer;
  next_slot text;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'dare' or r.status <> 'active' then raise exception 'dare not active'; end if;
  st := r.state;
  if st #>> '{round,status}' <> 'revealed' then raise exception 'no active dare'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  target_slot := st #>> '{round,targetSlot}';
  if my_slot <> target_slot then raise exception 'not the target player'; end if;

  dare_id := st #>> '{round,dareId}';
  intensity := coalesce((st #>> '{round,intensity}')::integer,1);
  if coalesce(p_completed,false) then
    reward := case intensity when 1 then 15 when 2 then 25 else 40 end;
  end if;

  score_p1 := coalesce((st->>'scoreP1')::integer,0);
  score_p2 := coalesce((st->>'scoreP2')::integer,0);
  if target_slot='player1' then score_p1:=score_p1+reward; else score_p2:=score_p2+reward; end if;
  completed_count := coalesce((st->>'completedRounds')::integer,0)+1;

  st := jsonb_set(st,'{scoreP1}',to_jsonb(score_p1),true);
  st := jsonb_set(st,'{scoreP2}',to_jsonb(score_p2),true);
  st := jsonb_set(st,'{completedRounds}',to_jsonb(completed_count),true);
  st := jsonb_set(st,'{usedDareIds}',coalesce(st->'usedDareIds','[]'::jsonb)||to_jsonb(array[dare_id]),true);
  st := jsonb_set(st,'{lastResult}',jsonb_build_object(
    'dareId',dare_id,'targetSlot',target_slot,'completed',coalesce(p_completed,false),
    'rewardPoints',reward,'passed',not coalesce(p_completed,false)
  ),true);
  st := jsonb_set(st,'{round}','null'::jsonb,true);

  if completed_count >= (st->>'targetCount')::integer then
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',current_turn=null,revision=revision+1,completed_at=now()
    where session_id=p_session_id;
  else
    next_slot := public.remote_v2_other_slot(target_slot);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=next_slot,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

-- ----------------------------------------------------------- permissions
revoke execute on function public.start_locked_remote_know_dare_v2(uuid,bigint,integer) from public;
revoke execute on function public.remote_know_me_start_round_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_know_me_submit_answer_v2(uuid,bigint,text,text,jsonb) from public;
revoke execute on function public.remote_know_me_submit_guess_v2(uuid,bigint,text,text) from public;
revoke execute on function public.remote_know_me_advance_v2(uuid,bigint,text,boolean) from public;
revoke execute on function public.remote_dare_draw_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_dare_redraw_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_dare_finish_v2(uuid,bigint,boolean) from public;

grant execute on function public.start_locked_remote_know_dare_v2(uuid,bigint,integer) to authenticated;
grant execute on function public.remote_know_me_start_round_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_know_me_submit_answer_v2(uuid,bigint,text,text,jsonb) to authenticated;
grant execute on function public.remote_know_me_submit_guess_v2(uuid,bigint,text,text) to authenticated;
grant execute on function public.remote_know_me_advance_v2(uuid,bigint,text,boolean) to authenticated;
grant execute on function public.remote_dare_draw_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_dare_redraw_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_dare_finish_v2(uuid,bigint,boolean) to authenticated;
