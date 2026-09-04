-- R8A: Remote Session V2 authoritative runtime for Board, Positions, Commands and Mixed.
-- Know Me + Dare are migrated in R8B. Truth remains R9.

create table if not exists public.remote_night_game_runtime_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  game_id text not null check (game_id in ('board','know_me','truth','dare','positions','commands','mixed')),
  status text not null default 'active' check (status in ('active','completed')),
  current_turn text check (current_turn in ('player1','player2')),
  state jsonb not null default '{}'::jsonb,
  revision bigint not null default 0 check (revision >= 0),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.remote_night_game_runtime_v2 enable row level security;
revoke all on table public.remote_night_game_runtime_v2 from anon;
revoke all on table public.remote_night_game_runtime_v2 from authenticated;

drop trigger if exists remote_night_game_runtime_v2_set_updated_at
  on public.remote_night_game_runtime_v2;
create trigger remote_night_game_runtime_v2_set_updated_at
  before update on public.remote_night_game_runtime_v2
  for each row execute function public.set_updated_at();

create or replace function public.remote_v2_slot_for_user(
  p_session public.remote_night_sessions_v2,
  p_user_id uuid
)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_session.player1_id = p_user_id then 'player1'
    when p_session.player2_id = p_user_id then 'player2'
    else null
  end;
$$;

revoke execute on function public.remote_v2_slot_for_user(public.remote_night_sessions_v2,uuid) from public;

create or replace function public.remote_v2_other_slot(p_slot text)
returns text
language sql
immutable
as $$
  select case when p_slot='player1' then 'player2' else 'player1' end;
$$;

revoke execute on function public.remote_v2_other_slot(text) from public;

create or replace function public.assert_remote_runtime_v2(
  p_session_id uuid,
  p_expected_revision bigint default null
)
returns public.remote_night_game_runtime_v2
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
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
  where session_id=s.id
  for update;

  if r.session_id is null then raise exception 'game runtime not found'; end if;
  if p_expected_revision is not null and r.revision <> p_expected_revision then
    raise exception 'stale runtime revision';
  end if;

  return r;
end;
$$;

revoke execute on function public.assert_remote_runtime_v2(uuid,bigint) from public;

create or replace function public.get_remote_game_runtime_v2(p_session_id uuid)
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

  if r.session_id is null then return null; end if;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());

  return jsonb_build_object(
    'sessionId',s.id,
    'sessionRevision',s.revision,
    'gameId',r.game_id,
    'status',r.status,
    'currentTurn',r.current_turn,
    'mySlot',my_slot,
    'runtimeRevision',r.revision,
    'state',r.state,
    'startedAt',r.started_at,
    'completedAt',r.completed_at
  );
end;
$$;

create or replace function public.start_locked_remote_game_v2(
  p_session_id uuid,
  p_expected_session_revision bigint,
  p_config jsonb default '{}'::jsonb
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
  next_state jsonb;
  target_count integer;
  layout text;
  active_ids jsonb;
  command_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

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

  if game_id in ('know_me','dare') then
    raise exception 'game moves to Remote V2 in R8B';
  end if;
  if game_id='truth' then
    raise exception 'truth game moves to Remote V2 in R9';
  end if;

  if game_id='board' then
    next_state := jsonb_build_object(
      'version',1,'game','board','turn','player1',
      'p1a',-1,'p1b',-1,'p2a',-1,'p2b',-1,
      'lastDie',null,'awaitingPick',false,'extraRolls',0,
      'firstFinishP1',false,'firstFinishP2',false,
      'scoreP1',0,'scoreP2',0,
      'scratchP1',0,'scratchP2',0,'fireP1',0,'fireP2',0,
      'winner',null,'lastEvent',null
    );

  elsif game_id='positions' then
    target_count := coalesce((p_config->>'targetCount')::integer,5);
    layout := coalesce(p_config->>'layout','fan');
    active_ids := coalesce(p_config->'activePositionIds','[]'::jsonb);

    if target_count not in (3,5,7,10) then raise exception 'invalid target count'; end if;
    if layout not in ('fan','grid','row','stack') then raise exception 'invalid layout'; end if;
    if jsonb_typeof(active_ids) <> 'array' or jsonb_array_length(active_ids) < target_count then
      raise exception 'not enough active position cards';
    end if;
    if exists (
      select 1 from jsonb_array_elements(active_ids) x
      where jsonb_typeof(x) <> 'number' or (x::text)::integer <= 0
    ) then raise exception 'invalid position pool'; end if;

    next_state := jsonb_build_object(
      'version',1,'game','positions','status','choosing','turn','player1',
      'targetCount',target_count,'layout',layout,'poolIds',active_ids,
      'offeredIds','[]'::jsonb,'candidateIds','[]'::jsonb,'selectedIds','[]'::jsonb,
      'executionIndex',0,'executionStartedAt',null,'executions','[]'::jsonb
    );

  elsif game_id='commands' then
    target_count := greatest(1,least(10,coalesce((p_config->>'targetCount')::integer,5)));
    select count(*) into command_count
    from public.remote_night_command_snapshots
    where session_id=s.id;
    if command_count < 1 then raise exception 'no night commands available'; end if;

    next_state := jsonb_build_object(
      'version',1,'game','commands','status','active','turn','player1',
      'targetCount',target_count,'completedCount',0,
      'usedCommandIds','[]'::jsonb,'round',null
    );

  elsif game_id='mixed' then
    target_count := greatest(1,least(10,coalesce((p_config->>'targetCount')::integer,5)));
    active_ids := coalesce(p_config->'activePositionIds','[]'::jsonb);
    select count(*) into command_count
    from public.remote_night_command_snapshots
    where session_id=s.id;
    if command_count < 1 then raise exception 'no night commands available'; end if;
    if jsonb_typeof(active_ids) <> 'array' or jsonb_array_length(active_ids) < 1 then
      raise exception 'no active position cards';
    end if;

    next_state := jsonb_build_object(
      'version',1,'game','mixed','status','active','turn','player1',
      'targetCount',target_count,'completedCount',0,'poolPositionIds',active_ids,
      'usedPositionIds','[]'::jsonb,'usedCommandIds','[]'::jsonb,'round',null
    );
  else
    raise exception 'unsupported game';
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
    revision=remote_night_game_runtime_v2.revision+1,
    started_at=now(),
    completed_at=null;

  update public.remote_night_sessions_v2
  set status='active',current_game=game_id,phase='game_active',revision=revision+1,
      started_at=coalesce(started_at,now())
  where id=s.id;

  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

-- Board: server rolls and server applies movement/effects.
create or replace function public.remote_board_roll_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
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
  die integer;
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'board' or r.status <> 'active' then raise exception 'board not active'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  st := r.state;

  if r.current_turn <> my_slot then raise exception 'not your turn'; end if;
  if coalesce((st->>'awaitingPick')::boolean,false) then raise exception 'pick a piece first'; end if;
  if st->>'winner' is not null then raise exception 'board completed'; end if;

  die := floor(random()*6)::integer + 1;
  st := jsonb_set(st,'{lastDie}',to_jsonb(die),true);
  st := jsonb_set(st,'{awaitingPick}','true'::jsonb,true);
  st := jsonb_set(st,'{lastEvent}',to_jsonb('rolled_'||die),true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_board_move_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_piece_id text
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
  other_slot text;
  prefix text;
  other_prefix text;
  piece_key text;
  other_a_key text;
  other_b_key text;
  score_key text;
  scratch_key text;
  fire_key text;
  first_key text;
  pos integer;
  die integer;
  other_a integer;
  other_b integer;
  new_pos integer;
  score integer;
  scratch integer;
  fire integer;
  extra integer;
  keep_turn boolean := false;
  safe boolean;
  first_done boolean;
  lucky integer;
  tmp integer;
  winner text := null;
  event_name text := 'moved';
begin
  if p_piece_id not in ('a','b') then raise exception 'invalid piece'; end if;
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'board' or r.status <> 'active' then raise exception 'board not active'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  other_slot := public.remote_v2_other_slot(my_slot);
  if r.current_turn <> my_slot then raise exception 'not your turn'; end if;

  st := r.state;
  if not coalesce((st->>'awaitingPick')::boolean,false) then raise exception 'roll first'; end if;
  die := coalesce((st->>'lastDie')::integer,0);
  if die not between 1 and 6 then raise exception 'invalid die state'; end if;

  prefix := case when my_slot='player1' then 'p1' else 'p2' end;
  other_prefix := case when my_slot='player1' then 'p2' else 'p1' end;
  piece_key := prefix||p_piece_id;
  other_a_key := other_prefix||'a';
  other_b_key := other_prefix||'b';
  score_key := case when my_slot='player1' then 'scoreP1' else 'scoreP2' end;
  scratch_key := case when my_slot='player1' then 'scratchP1' else 'scratchP2' end;
  fire_key := case when my_slot='player1' then 'fireP1' else 'fireP2' end;
  first_key := case when my_slot='player1' then 'firstFinishP1' else 'firstFinishP2' end;

  pos := coalesce((st->>piece_key)::integer,-1);
  if pos >= 35 then raise exception 'piece already finished'; end if;
  new_pos := case when pos < 0 then 0 else least(35,pos+die) end;
  score := coalesce((st->>score_key)::integer,0);
  scratch := coalesce((st->>scratch_key)::integer,0);
  fire := coalesce((st->>fire_key)::integer,0);
  extra := coalesce((st->>'extraRolls')::integer,0);

  -- Tile effects mirror the local Board's meaningful movement/reward behavior.
  if new_pos in (2,34) then score := score+5; event_name := 'heart'; end if;
  if new_pos=4 then event_name := 'question'; end if;
  if new_pos=8 then event_name := 'dare'; end if;
  if new_pos=13 then scratch := scratch+1; event_name := 'scratch'; end if;
  if new_pos=20 then score := score+12; event_name := 'crown'; end if;
  if new_pos=23 then fire := fire+1; event_name := 'fire'; end if;
  if new_pos=28 then new_pos := greatest(0,new_pos-3); event_name := 'back'; end if;
  if new_pos=33 then new_pos := least(35,new_pos+2); event_name := 'forward'; end if;

  if new_pos in (10,26) then
    lucky := floor(random()*6)::integer+1;
    event_name := 'lucky_'||lucky;
    if lucky=1 then score := score+30;
    elsif lucky=2 then scratch := scratch+1;
    elsif lucky=3 then fire := fire+1;
    elsif lucky=4 then new_pos := least(35,new_pos+2);
    elsif lucky=5 then new_pos := greatest(0,new_pos-2);
    else keep_turn := true;
    end if;
  end if;

  if new_pos=18 then
    other_a := coalesce((st->>other_a_key)::integer,-1);
    other_b := coalesce((st->>other_b_key)::integer,-1);
    if other_a > 0 and other_a < 35 and other_a not in (6,16,30) then
      tmp := new_pos; new_pos := other_a;
      st := jsonb_set(st,array[other_a_key],to_jsonb(tmp),true);
      event_name := 'swap';
    elsif other_b > 0 and other_b < 35 and other_b not in (6,16,30) then
      tmp := new_pos; new_pos := other_b;
      st := jsonb_set(st,array[other_b_key],to_jsonb(tmp),true);
      event_name := 'swap';
    else
      score := score+20; event_name := 'swap_bonus';
    end if;
  end if;

  -- Collision: safe/start/finish squares never collide.
  safe := new_pos in (0,6,16,30,35);
  if not safe then
    other_a := coalesce((st->>other_a_key)::integer,-1);
    other_b := coalesce((st->>other_b_key)::integer,-1);
    if other_a=new_pos then
      st := jsonb_set(st,array[other_a_key],to_jsonb(greatest(0,other_a-3)),true);
      score := score+20; event_name := 'collision';
    end if;
    if other_b=new_pos then
      st := jsonb_set(st,array[other_b_key],to_jsonb(greatest(0,other_b-3)),true);
      score := score+20; event_name := 'collision';
    end if;
  end if;

  st := jsonb_set(st,array[piece_key],to_jsonb(new_pos),true);

  first_done := coalesce((st->>first_key)::boolean,false);
  if new_pos=35 and not first_done then
    score := score+50;
    st := jsonb_set(st,array[first_key],'true'::jsonb,true);
    event_name := 'first_finish';
  end if;

  st := jsonb_set(st,array[score_key],to_jsonb(score),true);
  st := jsonb_set(st,array[scratch_key],to_jsonb(scratch),true);
  st := jsonb_set(st,array[fire_key],to_jsonb(fire),true);
  st := jsonb_set(st,'{awaitingPick}','false'::jsonb,true);
  st := jsonb_set(st,'{lastEvent}',to_jsonb(event_name),true);

  if coalesce((st->>(prefix||'a'))::integer,-1)=35
     and coalesce((st->>(prefix||'b'))::integer,-1)=35 then
    winner := my_slot;
    st := jsonb_set(st,'{winner}',to_jsonb(winner),true);
  end if;

  if winner is not null then
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',current_turn=null,revision=revision+1,completed_at=now()
    where session_id=p_session_id;
  else
    if (die=6 or keep_turn) and extra < 2 then
      extra := extra+1;
      st := jsonb_set(st,'{extraRolls}',to_jsonb(extra),true);
      st := jsonb_set(st,'{turn}',to_jsonb(my_slot),true);
      update public.remote_night_game_runtime_v2
      set state=st,current_turn=my_slot,revision=revision+1
      where session_id=p_session_id;
    else
      other_slot := public.remote_v2_other_slot(my_slot);
      st := jsonb_set(st,'{extraRolls}',to_jsonb(0),true);
      st := jsonb_set(st,'{turn}',to_jsonb(other_slot),true);
      update public.remote_night_game_runtime_v2
      set state=st,current_turn=other_slot,revision=revision+1
      where session_id=p_session_id;
    end if;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

-- Positions: server chooses face-down candidates from the active id pool.
create or replace function public.remote_positions_deal_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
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
  candidates integer[];
  candidate_json jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'positions' or r.status <> 'active' then raise exception 'positions not active'; end if;
  st := r.state;
  if st->>'status' <> 'choosing' then raise exception 'position selection closed'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if r.current_turn <> my_slot then raise exception 'not your turn'; end if;
  if jsonb_array_length(coalesce(st->'candidateIds','[]'::jsonb)) > 0 then
    return public.get_remote_game_runtime_v2(p_session_id);
  end if;

  select array_agg(id order by random()) into candidates
  from (
    select (x.value)::integer id
    from jsonb_array_elements_text(st->'poolIds') x
    where not exists (
      select 1 from jsonb_array_elements_text(coalesce(st->'offeredIds','[]'::jsonb)) o
      where (o.value)::integer=(x.value)::integer
    )
      and not exists (
      select 1 from jsonb_array_elements_text(coalesce(st->'selectedIds','[]'::jsonb)) z
      where (z.value)::integer=(x.value)::integer
    )
    order by random()
    limit 6
  ) q;

  if coalesce(cardinality(candidates),0)=0 then
    -- Exhausted offer history: recycle the pool except already selected ids.
    st := jsonb_set(st,'{offeredIds}','[]'::jsonb,true);
    select array_agg(id order by random()) into candidates
    from (
      select (x.value)::integer id
      from jsonb_array_elements_text(st->'poolIds') x
      where not exists (
        select 1 from jsonb_array_elements_text(coalesce(st->'selectedIds','[]'::jsonb)) z
        where (z.value)::integer=(x.value)::integer
      )
      order by random()
      limit 6
    ) q;
  end if;

  candidate_json := coalesce(to_jsonb(candidates),'[]'::jsonb);
  st := jsonb_set(st,'{candidateIds}',candidate_json,true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_positions_select_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_position_id integer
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
  next_slot text;
  selected_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'positions' or r.status <> 'active' then raise exception 'positions not active'; end if;
  st := r.state;
  if st->>'status' <> 'choosing' then raise exception 'position selection closed'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if r.current_turn <> my_slot then raise exception 'not your turn'; end if;

  if not exists (
    select 1 from jsonb_array_elements_text(coalesce(st->'candidateIds','[]'::jsonb)) x
    where (x.value)::integer=p_position_id
  ) then raise exception 'position is not in current offer'; end if;

  st := jsonb_set(st,'{offeredIds}',coalesce(st->'offeredIds','[]'::jsonb)||coalesce(st->'candidateIds','[]'::jsonb),true);
  st := jsonb_set(st,'{selectedIds}',coalesce(st->'selectedIds','[]'::jsonb)||to_jsonb(array[p_position_id]),true);
  st := jsonb_set(st,'{candidateIds}','[]'::jsonb,true);
  selected_count := jsonb_array_length(st->'selectedIds');

  if selected_count >= (st->>'targetCount')::integer then
    st := jsonb_set(st,'{status}',to_jsonb('ready'::text),true);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=null,revision=revision+1
    where session_id=p_session_id;
  else
    next_slot := public.remote_v2_other_slot(my_slot);
    st := jsonb_set(st,'{turn}',to_jsonb(next_slot),true);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=next_slot,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_positions_start_execution_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  st jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'positions' or r.status <> 'active' then raise exception 'positions not active'; end if;
  st := r.state;
  if st->>'status' <> 'ready' then raise exception 'positions not ready'; end if;

  st := jsonb_set(st,'{status}',to_jsonb('executing'::text),true);
  st := jsonb_set(st,'{executionIndex}',to_jsonb(0),true);
  st := jsonb_set(st,'{executionStartedAt}',to_jsonb(now()::text),true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;
  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_positions_finish_card_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_rating text,
  p_favorite boolean default false,
  p_repeat boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  st jsonb;
  idx integer;
  total integer;
  position_id integer;
  started timestamptz;
  duration_ms bigint;
  execution jsonb;
begin
  if p_rating not in ('love','good','okay','skip') then raise exception 'invalid rating'; end if;
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'positions' or r.status <> 'active' then raise exception 'positions not active'; end if;
  st := r.state;
  if st->>'status' <> 'executing' then raise exception 'positions not executing'; end if;

  idx := coalesce((st->>'executionIndex')::integer,0);
  total := jsonb_array_length(st->'selectedIds');
  if idx >= total then raise exception 'invalid execution index'; end if;
  select (x.value)::integer into position_id
  from jsonb_array_elements_text(st->'selectedIds') with ordinality x(value,ord)
  where x.ord=idx+1;

  started := nullif(st->>'executionStartedAt','')::timestamptz;
  duration_ms := case when started is null then 0 else greatest(0,(extract(epoch from (now()-started))*1000)::bigint) end;
  execution := jsonb_build_object(
    'positionId',position_id,'durationMs',duration_ms,'rating',p_rating,
    'favorite',coalesce(p_favorite,false),'repeat',coalesce(p_repeat,false),'completedAt',now()
  );
  st := jsonb_set(st,'{executions}',coalesce(st->'executions','[]'::jsonb)||jsonb_build_array(execution),true);

  if idx+1 >= total then
    st := jsonb_set(st,'{status}',to_jsonb('completed'::text),true);
    st := jsonb_set(st,'{executionStartedAt}','null'::jsonb,true);
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',revision=revision+1,completed_at=now()
    where session_id=p_session_id;
  else
    st := jsonb_set(st,'{executionIndex}',to_jsonb(idx+1),true);
    st := jsonb_set(st,'{executionStartedAt}',to_jsonb(now()::text),true);
    update public.remote_night_game_runtime_v2
    set state=st,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

-- Commands: each target receives a command selected from the other player's night snapshots.
create or replace function public.remote_commands_draw_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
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
  target_slot text;
  target_user uuid;
  owner_user uuid;
  card public.remote_night_command_snapshots;
  round_json jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'commands' or r.status <> 'active' then raise exception 'commands not active'; end if;
  st := r.state;
  if st->'round' is not null and jsonb_typeof(st->'round') <> 'null' then raise exception 'finish current command first'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  target_slot := r.current_turn;
  if public.remote_v2_slot_for_user(s,auth.uid()) <> target_slot then raise exception 'not your turn'; end if;
  target_user := case when target_slot='player1' then s.player1_id else s.player2_id end;
  owner_user := case when target_slot='player1' then s.player2_id else s.player1_id end;

  select * into card
  from public.remote_night_command_snapshots c
  where c.session_id=s.id
    and c.owner_user_id=owner_user
    and not exists (
      select 1 from jsonb_array_elements_text(coalesce(st->'usedCommandIds','[]'::jsonb)) u
      where u.value=c.id::text
    )
  order by random()
  limit 1;

  if card.id is null then
    select * into card
    from public.remote_night_command_snapshots c
    where c.session_id=s.id
      and not exists (
        select 1 from jsonb_array_elements_text(coalesce(st->'usedCommandIds','[]'::jsonb)) u
        where u.value=c.id::text
      )
    order by random()
    limit 1;
  end if;

  if card.id is null then raise exception 'no unused command available'; end if;

  round_json := jsonb_build_object(
    'kind','command','snapshotId',card.id,'text',card.text_snapshot,
    'intensity',card.intensity,'targetSlot',target_slot,'status','revealed'
  );
  st := jsonb_set(st,'{round}',round_json,true);

  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;
  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_commands_finish_v2(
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
  target_slot text;
  snapshot_id text;
  completed_count integer;
  next_slot text;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'commands' or r.status <> 'active' then raise exception 'commands not active'; end if;
  st := r.state;
  if st->'round' is null or jsonb_typeof(st->'round')='null' then raise exception 'no active command'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  target_slot := st#>>'{round,targetSlot}';
  if public.remote_v2_slot_for_user(s,auth.uid()) <> target_slot then raise exception 'not the target player'; end if;
  snapshot_id := st#>>'{round,snapshotId}';
  st := jsonb_set(st,'{usedCommandIds}',coalesce(st->'usedCommandIds','[]'::jsonb)||to_jsonb(array[snapshot_id]),true);
  completed_count := coalesce((st->>'completedCount')::integer,0)+1;
  st := jsonb_set(st,'{completedCount}',to_jsonb(completed_count),true);
  st := jsonb_set(st,'{lastResult}',jsonb_build_object('completed',coalesce(p_completed,false),'snapshotId',snapshot_id),true);
  st := jsonb_set(st,'{round}','null'::jsonb,true);

  if completed_count >= (st->>'targetCount')::integer then
    st := jsonb_set(st,'{status}',to_jsonb('completed'::text),true);
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',current_turn=null,revision=revision+1,completed_at=now()
    where session_id=p_session_id;
  else
    next_slot := public.remote_v2_other_slot(target_slot);
    st := jsonb_set(st,'{turn}',to_jsonb(next_slot),true);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=next_slot,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

-- Mixed: each turn randomly draws either an unused position or partner-authored command.
create or replace function public.remote_mixed_draw_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint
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
  target_slot text;
  owner_user uuid;
  command_card public.remote_night_command_snapshots;
  position_id integer;
  has_command boolean := false;
  has_position boolean := false;
  pick_command boolean;
  round_json jsonb;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'mixed' or r.status <> 'active' then raise exception 'mixed not active'; end if;
  st := r.state;
  if st->'round' is not null and jsonb_typeof(st->'round') <> 'null' then raise exception 'finish current mixed card first'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  target_slot := r.current_turn;
  if public.remote_v2_slot_for_user(s,auth.uid()) <> target_slot then raise exception 'not your turn'; end if;
  owner_user := case when target_slot='player1' then s.player2_id else s.player1_id end;

  select exists(
    select 1 from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id=owner_user
      and not exists (
        select 1 from jsonb_array_elements_text(coalesce(st->'usedCommandIds','[]'::jsonb)) u
        where u.value=c.id::text
      )
  ) into has_command;

  select exists(
    select 1 from jsonb_array_elements_text(st->'poolPositionIds') p
    where not exists (
      select 1 from jsonb_array_elements_text(coalesce(st->'usedPositionIds','[]'::jsonb)) u
      where u.value=p.value
    )
  ) into has_position;

  if not has_command and not has_position then raise exception 'mixed deck exhausted'; end if;
  pick_command := has_command and (not has_position or random() < 0.5);

  if pick_command then
    select * into command_card
    from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id=owner_user
      and not exists (
        select 1 from jsonb_array_elements_text(coalesce(st->'usedCommandIds','[]'::jsonb)) u
        where u.value=c.id::text
      )
    order by random() limit 1;

    round_json := jsonb_build_object(
      'kind','command','snapshotId',command_card.id,'text',command_card.text_snapshot,
      'intensity',command_card.intensity,'targetSlot',target_slot,'status','revealed','startedAt',now()
    );
  else
    select (p.value)::integer into position_id
    from jsonb_array_elements_text(st->'poolPositionIds') p
    where not exists (
      select 1 from jsonb_array_elements_text(coalesce(st->'usedPositionIds','[]'::jsonb)) u
      where u.value=p.value
    )
    order by random() limit 1;

    round_json := jsonb_build_object(
      'kind','position','positionId',position_id,
      'targetSlot',target_slot,'status','revealed','startedAt',now()
    );
  end if;

  st := jsonb_set(st,'{round}',round_json,true);
  update public.remote_night_game_runtime_v2
  set state=st,revision=revision+1
  where session_id=p_session_id;
  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

create or replace function public.remote_mixed_finish_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_completed boolean,
  p_rating text default null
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
  target_slot text;
  kind text;
  item_id text;
  completed_count integer;
  next_slot text;
begin
  if p_rating is not null and p_rating not in ('love','good','okay','skip') then raise exception 'invalid rating'; end if;
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id <> 'mixed' or r.status <> 'active' then raise exception 'mixed not active'; end if;
  st := r.state;
  if st->'round' is null or jsonb_typeof(st->'round')='null' then raise exception 'no active mixed card'; end if;

  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  target_slot := st#>>'{round,targetSlot}';
  if public.remote_v2_slot_for_user(s,auth.uid()) <> target_slot then raise exception 'not the target player'; end if;
  kind := st#>>'{round,kind}';

  if kind='command' then
    item_id := st#>>'{round,snapshotId}';
    st := jsonb_set(st,'{usedCommandIds}',coalesce(st->'usedCommandIds','[]'::jsonb)||to_jsonb(array[item_id]),true);
  elsif kind='position' then
    item_id := st#>>'{round,positionId}';
    st := jsonb_set(st,'{usedPositionIds}',coalesce(st->'usedPositionIds','[]'::jsonb)||to_jsonb(array[(item_id)::integer]),true);
  else
    raise exception 'invalid mixed round';
  end if;

  completed_count := coalesce((st->>'completedCount')::integer,0)+1;
  st := jsonb_set(st,'{completedCount}',to_jsonb(completed_count),true);
  st := jsonb_set(st,'{lastResult}',jsonb_build_object(
    'kind',kind,'itemId',item_id,'completed',coalesce(p_completed,false),'rating',p_rating,'completedAt',now()
  ),true);
  st := jsonb_set(st,'{round}','null'::jsonb,true);

  if completed_count >= (st->>'targetCount')::integer then
    st := jsonb_set(st,'{status}',to_jsonb('completed'::text),true);
    update public.remote_night_game_runtime_v2
    set state=st,status='completed',current_turn=null,revision=revision+1,completed_at=now()
    where session_id=p_session_id;
  else
    next_slot := public.remote_v2_other_slot(target_slot);
    st := jsonb_set(st,'{turn}',to_jsonb(next_slot),true);
    update public.remote_night_game_runtime_v2
    set state=st,current_turn=next_slot,revision=revision+1
    where session_id=p_session_id;
  end if;

  return public.get_remote_game_runtime_v2(p_session_id);
end;
$$;

-- Consent-safe exit: either participant may end any game and return to the shared lobby.
create or replace function public.end_remote_game_v2(
  p_session_id uuid,
  p_expected_session_revision bigint
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision <> p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is null then return true; end if;

  update public.remote_night_game_runtime_v2
  set status='completed',current_turn=null,completed_at=coalesce(completed_at,now()),revision=revision+1
  where session_id=s.id;

  update public.remote_night_game_lobby_v2
  set proposed_game=null,proposed_by=null,proposal_version=proposal_version+1,
      player1_confirmed=false,player2_confirmed=false,locked_game=null
  where session_id=s.id;

  update public.remote_night_sessions_v2
  set current_game=null,phase='game_lobby',revision=revision+1,
      state=jsonb_set(
        coalesce(state,'{}'::jsonb),'{gameLobby}',
        jsonb_build_object(
          'proposedGame',null,'proposedBySlot',null,'proposalVersion',
          coalesce((select proposal_version from public.remote_night_game_lobby_v2 where session_id=s.id),0),
          'player1Confirmed',false,'player2Confirmed',false,'bothConfirmed',false,'lockedGame',null
        ),true
      )
  where id=s.id;

  return true;
end;
$$;

revoke execute on function public.get_remote_game_runtime_v2(uuid) from public;
revoke execute on function public.start_locked_remote_game_v2(uuid,bigint,jsonb) from public;
revoke execute on function public.remote_board_roll_v2(uuid,bigint) from public;
revoke execute on function public.remote_board_move_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_positions_deal_v2(uuid,bigint) from public;
revoke execute on function public.remote_positions_select_v2(uuid,bigint,integer) from public;
revoke execute on function public.remote_positions_start_execution_v2(uuid,bigint) from public;
revoke execute on function public.remote_positions_finish_card_v2(uuid,bigint,text,boolean,boolean) from public;
revoke execute on function public.remote_commands_draw_v2(uuid,bigint) from public;
revoke execute on function public.remote_commands_finish_v2(uuid,bigint,boolean) from public;
revoke execute on function public.remote_mixed_draw_v2(uuid,bigint) from public;
revoke execute on function public.remote_mixed_finish_v2(uuid,bigint,boolean,text) from public;
revoke execute on function public.end_remote_game_v2(uuid,bigint) from public;

grant execute on function public.get_remote_game_runtime_v2(uuid) to authenticated;
grant execute on function public.start_locked_remote_game_v2(uuid,bigint,jsonb) to authenticated;
grant execute on function public.remote_board_roll_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_board_move_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_positions_deal_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_positions_select_v2(uuid,bigint,integer) to authenticated;
grant execute on function public.remote_positions_start_execution_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_positions_finish_card_v2(uuid,bigint,text,boolean,boolean) to authenticated;
grant execute on function public.remote_commands_draw_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_commands_finish_v2(uuid,bigint,boolean) to authenticated;
grant execute on function public.remote_mixed_draw_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_mixed_finish_v2(uuid,bigint,boolean,text) to authenticated;
grant execute on function public.end_remote_game_v2(uuid,bigint) to authenticated;
