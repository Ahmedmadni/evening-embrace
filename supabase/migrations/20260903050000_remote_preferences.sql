-- Phase 11C: private mutual preferences for Remote Play.
-- Preferences are scoped to the active remote session (one "night"), not the
-- couple forever. Raw answers are never directly readable by either partner;
-- clients only use SECURITY DEFINER RPCs that return submission status + the
-- mutual result.

create table if not exists public.remote_preference_submissions (
  session_id uuid not null references public.remote_game_sessions (id) on delete cascade,
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  player_slot text not null check (player_slot in ('player1', 'player2')),
  game_level text not null check (game_level in ('romantic', 'hot', 'after_hours')),
  answers jsonb not null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (session_id, user_id),
  unique (session_id, player_slot)
);

alter table public.remote_preference_submissions enable row level security;

drop trigger if exists remote_preference_submissions_set_updated_at
  on public.remote_preference_submissions;
create trigger remote_preference_submissions_set_updated_at
  before update on public.remote_preference_submissions
  for each row execute function public.set_updated_at();

-- No direct table policies are created intentionally. Even authenticated users
-- must use the RPCs below, so a partner can never SELECT the other's raw answers.
revoke all on table public.remote_preference_submissions from anon;
revoke all on table public.remote_preference_submissions from authenticated;

create or replace function public.get_remote_preferences_status()
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  my_couple_id uuid;
  active_session_id uuid;
  mine public.remote_preference_submissions;
  theirs public.remote_preference_submissions;
  effective_level text := null;
  mutual_ids text[] := array[]::text[];
  my_rank int;
  their_rank int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select m.couple_id into my_couple_id
  from public.couple_members m
  where m.user_id = auth.uid();

  if my_couple_id is null then
    raise exception 'no couple';
  end if;

  select s.id into active_session_id
  from public.remote_game_sessions s
  where s.couple_id = my_couple_id and s.status = 'active'
  limit 1;

  if active_session_id is null then
    raise exception 'no active remote session';
  end if;

  select * into mine
  from public.remote_preference_submissions p
  where p.session_id = active_session_id and p.user_id = auth.uid();

  select * into theirs
  from public.remote_preference_submissions p
  where p.session_id = active_session_id and p.user_id <> auth.uid()
  limit 1;

  if mine.user_id is not null and theirs.user_id is not null then
    my_rank := case mine.game_level when 'romantic' then 0 when 'hot' then 1 else 2 end;
    their_rank := case theirs.game_level when 'romantic' then 0 when 'hot' then 1 else 2 end;
    effective_level := case least(my_rank, their_rank)
      when 0 then 'romantic'
      when 1 then 'hot'
      else 'after_hours'
    end;

    select coalesce(array_agg(a.key order by a.key), array[]::text[])
      into mutual_ids
    from jsonb_each_text(mine.answers) a
    join jsonb_each_text(theirs.answers) b on b.key = a.key
    where
      (a.value = 'want' and b.value in ('want', 'maybe'))
      or (b.value = 'want' and a.value in ('want', 'maybe'));
  end if;

  return jsonb_build_object(
    'mySubmitted', mine.user_id is not null,
    'partnerSubmitted', theirs.user_id is not null,
    'bothSubmitted', mine.user_id is not null and theirs.user_id is not null,
    'myLevel', case when mine.user_id is not null then mine.game_level else null end,
    'effectiveLevel', effective_level,
    'mutualIds', to_jsonb(mutual_ids)
  );
end;
$$;

create or replace function public.submit_remote_preferences(
  p_level text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  my_couple_id uuid;
  my_slot text;
  active_session_id uuid;
  member_count int;
  allowed_ids text[];
  answer_count int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if p_level not in ('romantic', 'hot', 'after_hours') then
    raise exception 'invalid game level';
  end if;

  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'answers must be an object';
  end if;

  select m.couple_id, m.player_slot
    into my_couple_id, my_slot
  from public.couple_members m
  where m.user_id = auth.uid();

  if my_couple_id is null or my_slot is null then
    raise exception 'no couple';
  end if;

  select count(*) into member_count
  from public.couple_members m
  where m.couple_id = my_couple_id;

  if member_count < 2 then
    raise exception 'couple not fully linked';
  end if;

  select s.id into active_session_id
  from public.remote_game_sessions s
  where s.couple_id = my_couple_id and s.status = 'active'
  limit 1;

  if active_session_id is null then
    raise exception 'no active remote session';
  end if;

  allowed_ids := case p_level
    when 'romantic' then array[
      'memories', 'compliments', 'deep_questions', 'guess_partner',
      'light_dares', 'surprise_round', 'partner_pick'
    ]::text[]
    when 'hot' then array[
      'memories', 'compliments', 'deep_questions', 'guess_partner',
      'light_dares', 'bold_dares', 'surprise_round', 'private_rewards',
      'winner_command', 'partner_pick', 'mystery_card'
    ]::text[]
    else array[
      'memories', 'compliments', 'deep_questions', 'guess_partner',
      'light_dares', 'bold_dares', 'surprise_round', 'private_rewards',
      'winner_command', 'partner_pick', 'mystery_card', 'private_deck'
    ]::text[]
  end;

  if exists (
    select 1
    from jsonb_each_text(p_answers) e
    where not (e.key = any(allowed_ids))
       or e.value not in ('want', 'maybe', 'not_tonight')
  ) then
    raise exception 'invalid preference answer';
  end if;

  select count(*) into answer_count from jsonb_object_keys(p_answers);
  if answer_count <> cardinality(allowed_ids) then
    raise exception 'all eligible preferences must be answered';
  end if;

  insert into public.remote_preference_submissions (
    session_id, couple_id, user_id, player_slot, game_level, answers, submitted_at
  ) values (
    active_session_id, my_couple_id, auth.uid(), my_slot, p_level, p_answers, now()
  )
  on conflict (session_id, user_id)
  do update set
    player_slot = excluded.player_slot,
    game_level = excluded.game_level,
    answers = excluded.answers,
    submitted_at = now();

  return public.get_remote_preferences_status();
end;
$$;

revoke execute on function public.get_remote_preferences_status() from public;
revoke execute on function public.submit_remote_preferences(text, jsonb) from public;
grant execute on function public.get_remote_preferences_status() to authenticated;
grant execute on function public.submit_remote_preferences(text, jsonb) to authenticated;
