-- Phase 8B.4A: remote Know Me integration.
-- Depends on public.remote_game_sessions + public.is_couple_member (8B.3).
-- Adapts the existing pure Know Me engine (src/lib/game/knowMe.ts,
-- src/lib/game/questions.ts) rather than reimplementing it. Only the
-- answering player's secret answer needs a security boundary the shared
-- session row cannot provide (that row is readable by both couple
-- members via RLS). Question id, generated guess options, the guess, and
-- round lifecycle remain in remote_game_sessions.state; the computed
-- result is reconstructed client-side from durable inputs after reveal.

-- ------------------------------------------------------- private answers

create table if not exists public.remote_private_game_data (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.remote_game_sessions (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  round_id text not null,
  owner_slot text not null check (owner_slot in ('player1', 'player2')),
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  payload jsonb not null,
  revealed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, round_id, owner_slot)
);

alter table public.remote_private_game_data enable row level security;

drop trigger if exists remote_private_game_data_set_updated_at on public.remote_private_game_data;
create trigger remote_private_game_data_set_updated_at
  before update on public.remote_private_game_data
  for each row execute function public.set_updated_at();

-- SELECT only: the owner can always read their own submission; the
-- partner can read it only once explicitly revealed (flipped atomically
-- by submit_remote_know_me_guess, below — never by the client). No
-- INSERT/UPDATE policies: writes go through the RPCs only.
drop policy if exists "remote_private_game_data_select" on public.remote_private_game_data;
create policy "remote_private_game_data_select"
  on public.remote_private_game_data for select
  to authenticated
  using (
    owner_user_id = auth.uid()
    or (revealed and public.is_couple_member(couple_id))
  );

-- --------------------------------------------------------------- helper

create or replace function public.remote_caller_slot(target_couple_id uuid)
returns text
language sql
security definer
stable
set search_path = public
as $$
  select m.player_slot
  from public.couple_members m
  where m.couple_id = target_couple_id and m.user_id = auth.uid();
$$;

revoke execute on function public.remote_caller_slot(uuid) from public;
grant execute on function public.remote_caller_slot(uuid) to authenticated;

-- ---------------------------------------------------------- RPC surface

-- Starts a fresh Know Me round on an already-active remote session.
-- answeringSlot alternates from the previous know_me round (if any) —
-- never a client-supplied value — so the client cannot hand the "answer"
-- role to itself. An unfinished Know Me round cannot be overwritten.
create or replace function public.start_remote_know_me_round(
  p_session_id uuid,
  p_expected_revision bigint,
  p_question_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  prev_answering text;
  answering text;
  guessing text;
  new_round_id text := gen_random_uuid()::text;
  used_ids jsonb;
  next_state jsonb;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  if s.current_game = 'know_me'
    and coalesce(s.state ->> 'status', '') in ('answering', 'waiting_guess', 'reveal') then
    raise exception 'know me round already active';
  end if;

  prev_answering := case when s.current_game = 'know_me' then s.state ->> 'answeringSlot' else null end;
  answering := case
    when prev_answering = 'player1' then 'player2'
    when prev_answering = 'player2' then 'player1'
    else coalesce(s.current_player_slot, 'player1')
  end;
  guessing := case when answering = 'player1' then 'player2' else 'player1' end;

  -- Question history rides inside the session's own state (no separate
  -- table needed): carry the prior round's question id forward so the
  -- client can exclude it from selection, same as local same-phone play.
  used_ids := case
    when s.current_game = 'know_me' and s.state ? 'usedQuestionIds'
      then coalesce(s.state -> 'usedQuestionIds', '[]'::jsonb)
    else '[]'::jsonb
  end;
  if s.current_game = 'know_me' and s.state ? 'questionId' then
    used_ids := used_ids || to_jsonb(array[s.state ->> 'questionId']);
  end if;

  next_state := jsonb_build_object(
    'version', 1,
    'game', 'know_me',
    'roundId', new_round_id,
    'status', 'answering',
    'answeringSlot', answering,
    'guessingSlot', guessing,
    'questionId', p_question_id,
    'usedQuestionIds', used_ids
  );

  update public.remote_game_sessions
  set
    current_game = 'know_me',
    phase = 'answering',
    current_player_slot = answering,
    state = next_state,
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

-- Records the answering player's secret answer privately, then advances
-- the shared round to waiting_guess. generated_options are already safe
-- to share (the true answer is indistinguishable among them) — the
-- client builds them the same way local same-phone play does, via the
-- existing buildOptionsForRound().
create or replace function public.submit_remote_know_me_answer(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text,
  p_answer text,
  p_generated_options jsonb
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'answeringSlot') then
    raise exception 'not the answering player';
  end if;

  if s.phase <> 'answering' or (s.state ->> 'roundId') <> p_round_id then
    raise exception 'round not in answering phase';
  end if;

  insert into public.remote_private_game_data (session_id, couple_id, round_id, owner_slot, owner_user_id, payload)
  values (p_session_id, s.couple_id, p_round_id, caller_slot, auth.uid(), jsonb_build_object('answer', p_answer))
  on conflict (session_id, round_id, owner_slot)
  do update set payload = excluded.payload
  where public.remote_private_game_data.revealed = false;

  update public.remote_game_sessions
  set
    phase = 'guessing',
    current_player_slot = state ->> 'guessingSlot',
    state = state || jsonb_build_object('status', 'waiting_guess', 'generatedOptions', p_generated_options),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and phase = 'answering'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

-- Records the guessing player's guess, then flips the private answer to
-- revealed so both members can read it (via the SELECT policy above) and
-- compute the result locally with the existing computeResult() logic.
create or replace function public.submit_remote_know_me_guess(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text,
  p_guess text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'guessingSlot') then
    raise exception 'not the guessing player';
  end if;

  if s.phase <> 'guessing' or (s.state ->> 'roundId') <> p_round_id then
    raise exception 'round not in guessing phase';
  end if;

  update public.remote_private_game_data
  set revealed = true
  where session_id = p_session_id and round_id = p_round_id and owner_slot = (s.state ->> 'answeringSlot');

  update public.remote_game_sessions
  set
    phase = 'reveal',
    current_player_slot = null,
    state = state || jsonb_build_object('status', 'reveal', 'guess', p_guess),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and phase = 'guessing'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

-- Commits only the reveal -> completed transition. The result is never
-- accepted from the client or persisted as trusted score JSON. Both
-- clients reconstruct the display result from durable questionId + guess
-- + the revealed private answer using the existing pure Know Me engine.
create or replace function public.finalize_remote_know_me_round(
  p_session_id uuid,
  p_expected_revision bigint,
  p_round_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then
    raise exception 'not found or unauthorized';
  end if;

  if s.phase <> 'reveal' or (s.state ->> 'roundId') <> p_round_id then
    raise exception 'round not in reveal phase';
  end if;

  update public.remote_game_sessions
  set
    phase = 'completed',
    current_player_slot = null,
    state = state || jsonb_build_object('status', 'completed'),
    revision = revision + 1
  where id = p_session_id
    and status = 'active'
    and revision = p_expected_revision
    and phase = 'reveal'
    and public.is_couple_member(couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

revoke execute on function public.start_remote_know_me_round(uuid, bigint, text) from public;
revoke execute on function public.submit_remote_know_me_answer(uuid, bigint, text, text, jsonb) from public;
revoke execute on function public.submit_remote_know_me_guess(uuid, bigint, text, text) from public;
revoke execute on function public.finalize_remote_know_me_round(uuid, bigint, text) from public;

grant execute on function public.start_remote_know_me_round(uuid, bigint, text) to authenticated;
grant execute on function public.submit_remote_know_me_answer(uuid, bigint, text, text, jsonb) to authenticated;
grant execute on function public.submit_remote_know_me_guess(uuid, bigint, text, text) to authenticated;
grant execute on function public.finalize_remote_know_me_round(uuid, bigint, text) to authenticated;
