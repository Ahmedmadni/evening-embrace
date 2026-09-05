-- R10: reusable game primitives layered on top of Remote Game Runtime V2.
-- These helpers are intentionally generic so later games can reuse private choices,
-- both-locked reveal, server RNG, pool sampling, draft/elimination/risk state,
-- resume snapshots and a common completion outcome contract.

create table if not exists public.remote_night_game_secret_choices_v2 (
  session_id uuid not null references public.remote_night_sessions_v2(id) on delete cascade,
  game_id text not null,
  choice_key text not null check (
    char_length(choice_key) between 1 and 64
    and choice_key ~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$'
  ),
  owner_slot text not null check (owner_slot in ('player1','player2')),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  locked_at timestamptz not null default now(),
  revealed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(session_id,game_id,choice_key,owner_slot)
);

alter table public.remote_night_game_secret_choices_v2 enable row level security;
revoke all on table public.remote_night_game_secret_choices_v2 from anon;
revoke all on table public.remote_night_game_secret_choices_v2 from authenticated;

drop trigger if exists remote_night_game_secret_choices_v2_set_updated_at
  on public.remote_night_game_secret_choices_v2;
create trigger remote_night_game_secret_choices_v2_set_updated_at
  before update on public.remote_night_game_secret_choices_v2
  for each row execute function public.set_updated_at();


-- ============================================================
-- SECRET CHOICE + BOTH-LOCKED REVEAL
-- ============================================================

create or replace function public.remote_game_secret_choice_status_v2(
  p_session_id uuid,
  p_choice_key text
)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  my_slot text;
  partner_slot text;
  my_locked boolean := false;
  partner_locked boolean := false;
  both_locked boolean := false;
  is_revealed boolean := false;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);

  if s.id is null then raise exception 'remote night not available'; end if;

  select * into r
  from public.remote_night_game_runtime_v2
  where session_id=s.id;

  if r.session_id is null then raise exception 'game runtime not found'; end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  partner_slot := public.remote_v2_other_slot(my_slot);

  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=partner_slot),false),
    count(*)=2,
    coalesce(bool_and(revealed_at is not null),false)
  into my_locked,partner_locked,both_locked,is_revealed
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id
    and game_id=r.game_id
    and choice_key=p_choice_key;

  return jsonb_build_object(
    'choiceKey',p_choice_key,
    'gameId',r.game_id,
    'myLocked',my_locked,
    'partnerLocked',partner_locked,
    'bothLocked',both_locked,
    'revealed',is_revealed
  );
end;
$$;


create or replace function public.remote_game_secret_choice_submit_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice_key text,
  p_payload jsonb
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
  if p_choice_key is null
     or char_length(p_choice_key) not between 1 and 64
     or p_choice_key !~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$'
  then
    raise exception 'invalid secret choice key';
  end if;

  if p_payload is null or jsonb_typeof(p_payload)='null' then
    raise exception 'secret choice payload required';
  end if;

  if octet_length(p_payload::text) > 4096 then
    raise exception 'secret choice payload too large';
  end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,r.game_id,p_choice_key,my_slot,auth.uid(),p_payload,now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot)
  do update set
    owner_user_id=excluded.owner_user_id,
    payload=excluded.payload,
    locked_at=now(),
    revealed_at=null
  where public.remote_night_game_secret_choices_v2.revealed_at is null;

  if not found then
    raise exception 'secret choice already revealed';
  end if;

  -- Revision bump is deliberate: the shared runtime row is the Realtime wake-up signal.
  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=s.id;

  return public.remote_game_secret_choice_status_v2(s.id,p_choice_key);
end;
$$;


create or replace function public.remote_game_secret_choice_reveal_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice_key text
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

  select
    max(payload) filter (where owner_slot='player1'),
    max(payload) filter (where owner_slot='player2'),
    count(*)
  into p1,p2,row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key;

  if row_count <> 2 or p1 is null or p2 is null then
    raise exception 'both players must lock before reveal';
  end if;

  update public.remote_night_game_secret_choices_v2
  set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key;

  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=p_session_id;

  return jsonb_build_object(
    'choiceKey',p_choice_key,
    'gameId',r.game_id,
    'player1',p1,
    'player2',p2,
    'revealed',true
  );
end;
$$;


create or replace function public.remote_game_secret_choice_reset_v2(
  p_session_id uuid,
  p_game_id text,
  p_choice_key text
)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id=p_game_id
    and choice_key=p_choice_key;
$$;


-- ============================================================
-- SERVER RNG + GENERIC ELIGIBLE CARD POOL RESOLVER
-- ============================================================

create or replace function public.remote_game_rng_int_v2(
  p_min integer,
  p_max integer
)
returns integer
language plpgsql
volatile
as $$
begin
  if p_max < p_min then raise exception 'invalid rng range'; end if;
  return p_min + floor(random() * ((p_max-p_min)+1))::integer;
end;
$$;


create or replace function public.remote_game_resolve_card_pool_v2(
  p_eligible_pool jsonb,
  p_excluded jsonb default '[]'::jsonb,
  p_count integer default 1
)
returns jsonb
language plpgsql
volatile
as $$
declare
  result jsonb;
begin
  if p_eligible_pool is null or jsonb_typeof(p_eligible_pool) <> 'array' then
    raise exception 'eligible pool must be an array';
  end if;
  if p_excluded is null or jsonb_typeof(p_excluded) <> 'array' then
    raise exception 'excluded pool must be an array';
  end if;
  if p_count < 0 or p_count > 100 then raise exception 'invalid pool count'; end if;

  select coalesce(jsonb_agg(candidate),'[]'::jsonb)
  into result
  from (
    select e.value as candidate
    from jsonb_array_elements(p_eligible_pool) e
    where not exists (
      select 1
      from jsonb_array_elements(p_excluded) x
      where x.value=e.value
    )
    group by e.value
    order by random()
    limit p_count
  ) picked;

  return result;
end;
$$;


-- ============================================================
-- GENERIC STATE BUILDERS
-- ============================================================

create or replace function public.remote_game_init_draft_state_v2(
  p_pool jsonb,
  p_rounds integer default 1
)
returns jsonb
language plpgsql
immutable
as $$
begin
  if p_pool is null or jsonb_typeof(p_pool) <> 'array' then
    raise exception 'draft pool must be an array';
  end if;
  if p_rounds < 1 or p_rounds > 20 then raise exception 'invalid draft rounds'; end if;

  return jsonb_build_object(
    'phase','drafting',
    'round',1,
    'rounds',p_rounds,
    'pool',p_pool,
    'picksP1','[]'::jsonb,
    'picksP2','[]'::jsonb,
    'discarded','[]'::jsonb,
    'blocked','[]'::jsonb
  );
end;
$$;


create or replace function public.remote_game_init_elimination_state_v2(
  p_candidates jsonb
)
returns jsonb
language plpgsql
immutable
as $$
begin
  if p_candidates is null or jsonb_typeof(p_candidates) <> 'array'
     or jsonb_array_length(p_candidates) < 2
  then
    raise exception 'elimination requires at least two candidates';
  end if;

  return jsonb_build_object(
    'phase','elimination',
    'round',1,
    'matchIndex',0,
    'candidates',p_candidates,
    'roundWinners','[]'::jsonb,
    'champion',null
  );
end;
$$;


create or replace function public.remote_game_init_risk_state_v2()
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'currentPot',0,
    'bankedP1',0,
    'bankedP2',0,
    'riskLevel',0,
    'modifiers','[]'::jsonb
  );
$$;


-- ============================================================
-- COMMON GAME COMPLETION OUTCOME CONTRACT
-- ============================================================

create or replace function public.remote_game_complete_with_outcome_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_outcome jsonb
)
returns public.remote_night_game_runtime_v2
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  outcome_type text;
  winner_slot text;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;

  if p_outcome is null or jsonb_typeof(p_outcome) <> 'object' then
    raise exception 'invalid game outcome';
  end if;

  outcome_type := p_outcome->>'type';
  winner_slot := p_outcome->>'winnerSlot';

  if outcome_type not in ('competitive','shared','none') then
    raise exception 'invalid outcome type';
  end if;

  if outcome_type='competitive'
     and winner_slot is not null
     and winner_slot not in ('player1','player2','tie')
  then
    raise exception 'invalid winner slot';
  end if;

  update public.remote_night_game_runtime_v2
  set
    state=jsonb_set(state,'{outcome}',p_outcome,true),
    status='completed',
    current_turn=null,
    revision=revision+1,
    completed_at=now()
  where session_id=p_session_id
  returning * into r;

  return r;
end;
$$;


-- ============================================================
-- AUTHORITATIVE RESUME SNAPSHOT
-- ============================================================

create or replace function public.get_remote_game_resume_v2(
  p_session_id uuid
)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  runtime_json jsonb;
  my_slot text;
  partner_slot text;
  secret_summary jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);

  if s.id is null then raise exception 'remote night not available'; end if;

  select * into r
  from public.remote_night_game_runtime_v2
  where session_id=s.id;

  runtime_json := public.get_remote_game_runtime_v2(s.id);
  if r.session_id is null then
    return jsonb_build_object(
      'runtime',null,
      'secretChoices','[]'::jsonb,
      'serverTime',now()
    );
  end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  partner_slot := public.remote_v2_other_slot(my_slot);

  select coalesce(jsonb_agg(summary order by summary->>'choiceKey'),'[]'::jsonb)
  into secret_summary
  from (
    select jsonb_build_object(
      'choiceKey',choice_key,
      'myLocked',bool_or(owner_slot=my_slot),
      'partnerLocked',bool_or(owner_slot=partner_slot),
      'bothLocked',count(*)=2,
      'revealed',bool_and(revealed_at is not null)
    ) as summary
    from public.remote_night_game_secret_choices_v2
    where session_id=s.id
      and game_id=r.game_id
    group by choice_key
  ) q;

  return jsonb_build_object(
    'runtime',runtime_json,
    'secretChoices',secret_summary,
    'serverTime',now()
  );
end;
$$;


-- ============================================================
-- PERMISSIONS
-- ============================================================

revoke execute on function public.remote_game_secret_choice_status_v2(uuid,text) from public;
revoke execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) from public;
revoke execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) from public;
revoke execute on function public.get_remote_game_resume_v2(uuid) from public;

grant execute on function public.remote_game_secret_choice_status_v2(uuid,text) to authenticated;
grant execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) to authenticated;
grant execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) to authenticated;
grant execute on function public.get_remote_game_resume_v2(uuid) to authenticated;

revoke execute on function public.remote_game_secret_choice_reset_v2(uuid,text,text) from public;
revoke execute on function public.remote_game_secret_choice_reset_v2(uuid,text,text) from authenticated;
revoke execute on function public.remote_game_rng_int_v2(integer,integer) from public;
revoke execute on function public.remote_game_rng_int_v2(integer,integer) from authenticated;
revoke execute on function public.remote_game_resolve_card_pool_v2(jsonb,jsonb,integer) from public;
revoke execute on function public.remote_game_resolve_card_pool_v2(jsonb,jsonb,integer) from authenticated;
revoke execute on function public.remote_game_init_draft_state_v2(jsonb,integer) from public;
revoke execute on function public.remote_game_init_draft_state_v2(jsonb,integer) from authenticated;
revoke execute on function public.remote_game_init_elimination_state_v2(jsonb) from public;
revoke execute on function public.remote_game_init_elimination_state_v2(jsonb) from authenticated;
revoke execute on function public.remote_game_init_risk_state_v2() from public;
revoke execute on function public.remote_game_init_risk_state_v2() from authenticated;
revoke execute on function public.remote_game_complete_with_outcome_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.remote_game_complete_with_outcome_v2(uuid,bigint,jsonb) from authenticated;
