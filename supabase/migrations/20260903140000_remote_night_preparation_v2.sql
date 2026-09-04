-- R6: Remote Session V2 boundaries/preferences + pre-night guidance + ready gate.
-- Raw answers are private. The shared session receives only submission/readiness
-- status, effective shared level, and mutually accepted preference ids.

create table if not exists public.remote_night_preference_submissions_v2 (
  session_id uuid not null references public.remote_night_sessions_v2(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_slot text not null check (player_slot in ('player1','player2')),
  game_level text not null check (game_level in ('romantic','hot','after_hours')),
  answers jsonb not null,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(session_id,user_id),
  unique(session_id,player_slot)
);

alter table public.remote_night_preference_submissions_v2 enable row level security;
revoke all on table public.remote_night_preference_submissions_v2 from anon;
revoke all on table public.remote_night_preference_submissions_v2 from authenticated;

drop trigger if exists remote_night_preference_submissions_v2_set_updated_at
  on public.remote_night_preference_submissions_v2;
create trigger remote_night_preference_submissions_v2_set_updated_at
  before update on public.remote_night_preference_submissions_v2
  for each row execute function public.set_updated_at();

create table if not exists public.remote_night_readiness_v2 (
  session_id uuid not null references public.remote_night_sessions_v2(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_slot text not null check (player_slot in ('player1','player2')),
  guidance_acknowledged boolean not null default false,
  ready boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key(session_id,user_id),
  unique(session_id,player_slot)
);

alter table public.remote_night_readiness_v2 enable row level security;
revoke all on table public.remote_night_readiness_v2 from anon;
revoke all on table public.remote_night_readiness_v2 from authenticated;

drop trigger if exists remote_night_readiness_v2_set_updated_at
  on public.remote_night_readiness_v2;
create trigger remote_night_readiness_v2_set_updated_at
  before update on public.remote_night_readiness_v2
  for each row execute function public.set_updated_at();

create or replace function public.sync_remote_night_preparation_v2(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  p1 public.remote_night_preference_submissions_v2;
  p2 public.remote_night_preference_submissions_v2;
  r1 public.remote_night_readiness_v2;
  r2 public.remote_night_readiness_v2;
  effective_level text := null;
  mutual_ids text[] := array[]::text[];
  p1_rank integer;
  p2_rank integer;
  both_submitted boolean;
  both_guidance boolean;
  both_ready boolean;
  next_phase text;
begin
  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
  for update;

  if s.id is null then raise exception 'remote night not found'; end if;
  if s.current_game is not null then raise exception 'night preparation is closed'; end if;

  insert into public.remote_night_readiness_v2(session_id,user_id,player_slot)
  values(s.id,s.player1_id,'player1'),(s.id,s.player2_id,'player2')
  on conflict(session_id,user_id) do nothing;

  select * into p1 from public.remote_night_preference_submissions_v2
  where session_id=s.id and user_id=s.player1_id;
  select * into p2 from public.remote_night_preference_submissions_v2
  where session_id=s.id and user_id=s.player2_id;
  select * into r1 from public.remote_night_readiness_v2
  where session_id=s.id and user_id=s.player1_id;
  select * into r2 from public.remote_night_readiness_v2
  where session_id=s.id and user_id=s.player2_id;

  both_submitted := p1.user_id is not null and p2.user_id is not null;

  if both_submitted then
    p1_rank := case p1.game_level when 'romantic' then 0 when 'hot' then 1 else 2 end;
    p2_rank := case p2.game_level when 'romantic' then 0 when 'hot' then 1 else 2 end;
    effective_level := case least(p1_rank,p2_rank)
      when 0 then 'romantic'
      when 1 then 'hot'
      else 'after_hours'
    end;

    select coalesce(array_agg(a.key order by a.key),array[]::text[])
    into mutual_ids
    from jsonb_each_text(p1.answers) a
    join jsonb_each_text(p2.answers) b on b.key=a.key
    where
      (a.value='want' and b.value in ('want','maybe'))
      or (b.value='want' and a.value in ('want','maybe'));
  end if;

  both_guidance := both_submitted
    and coalesce(r1.guidance_acknowledged,false)
    and coalesce(r2.guidance_acknowledged,false);
  both_ready := both_guidance and coalesce(r1.ready,false) and coalesce(r2.ready,false);

  next_phase := case
    when not both_submitted then 'preferences_preparation'
    when not both_guidance then 'pre_night_guidance'
    when not both_ready then 'ready_check'
    else 'game_lobby'
  end;

  update public.remote_night_sessions_v2
  set phase=next_phase,
      state=jsonb_set(
        coalesce(state,'{}'::jsonb),
        '{nightPreparation}',
        jsonb_build_object(
          'player1Submitted',p1.user_id is not null,
          'player2Submitted',p2.user_id is not null,
          'bothSubmitted',both_submitted,
          'effectiveLevel',effective_level,
          'mutualIds',to_jsonb(mutual_ids),
          'player1Guidance',coalesce(r1.guidance_acknowledged,false),
          'player2Guidance',coalesce(r2.guidance_acknowledged,false),
          'bothGuidance',both_guidance,
          'player1Ready',coalesce(r1.ready,false),
          'player2Ready',coalesce(r2.ready,false),
          'bothReady',both_ready
        ),
        true
      ),
      revision=revision+1
  where id=s.id;
end;
$$;

revoke execute on function public.sync_remote_night_preparation_v2(uuid) from public;

create or replace function public.get_remote_night_preparation_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  mine public.remote_night_preference_submissions_v2;
  theirs public.remote_night_preference_submissions_v2;
  my_ready public.remote_night_readiness_v2;
  their_ready public.remote_night_readiness_v2;
  my_slot text;
  partner_id uuid;
  effective_level text := null;
  mutual_ids text[] := array[]::text[];
  my_rank integer;
  their_rank integer;
  both_submitted boolean;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.current_game is not null then raise exception 'night preparation is closed'; end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  partner_id := case when s.player1_id=auth.uid() then s.player2_id else s.player1_id end;

  insert into public.remote_night_readiness_v2(session_id,user_id,player_slot)
  values(s.id,s.player1_id,'player1'),(s.id,s.player2_id,'player2')
  on conflict(session_id,user_id) do nothing;

  select * into mine from public.remote_night_preference_submissions_v2
  where session_id=s.id and user_id=auth.uid();
  select * into theirs from public.remote_night_preference_submissions_v2
  where session_id=s.id and user_id=partner_id;
  select * into my_ready from public.remote_night_readiness_v2
  where session_id=s.id and user_id=auth.uid();
  select * into their_ready from public.remote_night_readiness_v2
  where session_id=s.id and user_id=partner_id;

  both_submitted := mine.user_id is not null and theirs.user_id is not null;
  if both_submitted then
    my_rank := case mine.game_level when 'romantic' then 0 when 'hot' then 1 else 2 end;
    their_rank := case theirs.game_level when 'romantic' then 0 when 'hot' then 1 else 2 end;
    effective_level := case least(my_rank,their_rank)
      when 0 then 'romantic'
      when 1 then 'hot'
      else 'after_hours'
    end;

    select coalesce(array_agg(a.key order by a.key),array[]::text[])
    into mutual_ids
    from jsonb_each_text(mine.answers) a
    join jsonb_each_text(theirs.answers) b on b.key=a.key
    where
      (a.value='want' and b.value in ('want','maybe'))
      or (b.value='want' and a.value in ('want','maybe'));
  end if;

  return jsonb_build_object(
    'sessionId',s.id,
    'phase',s.phase,
    'mySlot',my_slot,
    'mySubmitted',mine.user_id is not null,
    'partnerSubmitted',theirs.user_id is not null,
    'bothSubmitted',both_submitted,
    'myLevel',case when mine.user_id is not null then mine.game_level else null end,
    'myAnswers',case when mine.user_id is not null then mine.answers else '{}'::jsonb end,
    'effectiveLevel',effective_level,
    'mutualIds',to_jsonb(mutual_ids),
    'myGuidanceAcknowledged',coalesce(my_ready.guidance_acknowledged,false),
    'partnerGuidanceAcknowledged',coalesce(their_ready.guidance_acknowledged,false),
    'bothGuidanceAcknowledged',coalesce(my_ready.guidance_acknowledged,false) and coalesce(their_ready.guidance_acknowledged,false),
    'myReady',coalesce(my_ready.ready,false),
    'partnerReady',coalesce(their_ready.ready,false),
    'bothReady',coalesce(my_ready.ready,false) and coalesce(their_ready.ready,false)
  );
end;
$$;

create or replace function public.submit_remote_night_preferences_v2(
  p_session_id uuid,
  p_level text,
  p_answers jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  my_slot text;
  allowed_ids text[];
  answer_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_level not in ('romantic','hot','after_hours') then raise exception 'invalid game level'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then raise exception 'answers must be an object'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.current_game is not null or s.phase not in (
    'commands_ready','preferences_preparation','pre_night_guidance','ready_check','game_lobby'
  ) then raise exception 'night preparation is closed'; end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  allowed_ids := case p_level
    when 'romantic' then array[
      'memories','compliments','deep_questions','guess_partner','light_dares','surprise_round','partner_pick'
    ]::text[]
    when 'hot' then array[
      'memories','compliments','deep_questions','guess_partner','light_dares','bold_dares','surprise_round',
      'private_rewards','winner_command','partner_pick','mystery_card'
    ]::text[]
    else array[
      'memories','compliments','deep_questions','guess_partner','light_dares','bold_dares','surprise_round',
      'private_rewards','winner_command','partner_pick','mystery_card','private_deck'
    ]::text[]
  end;

  if exists (
    select 1 from jsonb_each_text(p_answers) e
    where not (e.key=any(allowed_ids))
       or e.value not in ('want','maybe','not_tonight')
  ) then raise exception 'invalid preference answer'; end if;

  select count(*) into answer_count from jsonb_object_keys(p_answers);
  if answer_count <> cardinality(allowed_ids) then raise exception 'all eligible preferences must be answered'; end if;

  insert into public.remote_night_preference_submissions_v2(
    session_id,user_id,player_slot,game_level,answers,submitted_at
  ) values(
    s.id,auth.uid(),my_slot,p_level,p_answers,now()
  )
  on conflict(session_id,user_id) do update set
    player_slot=excluded.player_slot,
    game_level=excluded.game_level,
    answers=excluded.answers,
    submitted_at=now();

  -- Any boundaries change invalidates previous guidance/ready acknowledgements
  -- for both players. Nobody can continue on stale consent settings.
  insert into public.remote_night_readiness_v2(session_id,user_id,player_slot)
  values(s.id,s.player1_id,'player1'),(s.id,s.player2_id,'player2')
  on conflict(session_id,user_id) do nothing;

  update public.remote_night_readiness_v2
  set guidance_acknowledged=false,ready=false
  where session_id=s.id;

  perform public.sync_remote_night_preparation_v2(s.id);
  return public.get_remote_night_preparation_v2(s.id);
end;
$$;

create or replace function public.ack_remote_night_guidance_v2(
  p_session_id uuid,
  p_acknowledged boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  my_slot text;
  submitted_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.current_game is not null or s.phase not in ('pre_night_guidance','ready_check','game_lobby') then
    raise exception 'guidance acknowledgement unavailable';
  end if;

  select count(*) into submitted_count
  from public.remote_night_preference_submissions_v2
  where session_id=s.id;
  if submitted_count <> 2 then raise exception 'both preferences are required'; end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  insert into public.remote_night_readiness_v2(session_id,user_id,player_slot,guidance_acknowledged,ready)
  values(s.id,auth.uid(),my_slot,coalesce(p_acknowledged,false),false)
  on conflict(session_id,user_id) do update set
    guidance_acknowledged=excluded.guidance_acknowledged,
    ready=false;

  perform public.sync_remote_night_preparation_v2(s.id);
  return public.get_remote_night_preparation_v2(s.id);
end;
$$;

create or replace function public.set_remote_night_ready_v2(
  p_session_id uuid,
  p_ready boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  my_slot text;
  submitted_count integer;
  guidance_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.current_game is not null or s.phase not in ('ready_check','game_lobby') then
    raise exception 'ready check unavailable';
  end if;

  select count(*) into submitted_count
  from public.remote_night_preference_submissions_v2
  where session_id=s.id;
  select count(*) into guidance_count
  from public.remote_night_readiness_v2
  where session_id=s.id and guidance_acknowledged=true;

  if submitted_count <> 2 or guidance_count <> 2 then
    raise exception 'pre-night preparation is incomplete';
  end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  insert into public.remote_night_readiness_v2(session_id,user_id,player_slot,guidance_acknowledged,ready)
  values(s.id,auth.uid(),my_slot,true,coalesce(p_ready,false))
  on conflict(session_id,user_id) do update set ready=excluded.ready;

  perform public.sync_remote_night_preparation_v2(s.id);
  return public.get_remote_night_preparation_v2(s.id);
end;
$$;

revoke execute on function public.get_remote_night_preparation_v2(uuid) from public;
revoke execute on function public.submit_remote_night_preferences_v2(uuid,text,jsonb) from public;
revoke execute on function public.ack_remote_night_guidance_v2(uuid,boolean) from public;
revoke execute on function public.set_remote_night_ready_v2(uuid,boolean) from public;

grant execute on function public.get_remote_night_preparation_v2(uuid) to authenticated;
grant execute on function public.submit_remote_night_preferences_v2(uuid,text,jsonb) to authenticated;
grant execute on function public.ack_remote_night_guidance_v2(uuid,boolean) to authenticated;
grant execute on function public.set_remote_night_ready_v2(uuid,boolean) to authenticated;
