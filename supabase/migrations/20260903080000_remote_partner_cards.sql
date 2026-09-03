-- Phase 11G: Remote Partner Cards / Command Night.
-- User-authored card text is private to the linked couple and is never seeded by the app.

create table if not exists public.remote_partner_cards (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_slot text not null check (owner_slot in ('player1','player2')),
  text text not null check (char_length(btrim(text)) between 1 and 240),
  intensity text not null check (intensity in ('romantic','bold','very_bold')),
  active boolean not null default true,
  include_in_random boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_partner_cards enable row level security;

drop trigger if exists remote_partner_cards_set_updated_at on public.remote_partner_cards;
create trigger remote_partner_cards_set_updated_at
  before update on public.remote_partner_cards
  for each row execute function public.set_updated_at();

drop policy if exists "remote_partner_cards_select_member" on public.remote_partner_cards;
create policy "remote_partner_cards_select_member"
  on public.remote_partner_cards for select to authenticated
  using (public.is_couple_member(couple_id));

grant select on table public.remote_partner_cards to authenticated;
revoke all on table public.remote_partner_cards from anon;

create table if not exists public.remote_partner_card_deck_state (
  couple_id uuid primary key references public.couples(id) on delete cascade,
  cycle integer not null default 1 check (cycle >= 1),
  selected_ids uuid[] not null default '{}'::uuid[],
  last_selected_id uuid,
  updated_at timestamptz not null default now()
);

alter table public.remote_partner_card_deck_state enable row level security;
revoke all on table public.remote_partner_card_deck_state from anon;
revoke all on table public.remote_partner_card_deck_state from authenticated;

create table if not exists public.remote_partner_card_history (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  session_id uuid not null references public.remote_game_sessions(id) on delete cascade,
  night_id text not null,
  execution_index integer not null check (execution_index >= 0),
  card_id uuid not null,
  outcome text not null check (outcome in ('done','skip')),
  favorite boolean not null default false,
  repeat boolean not null default false,
  recorded_by uuid not null references auth.users(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique(session_id, night_id, execution_index)
);

alter table public.remote_partner_card_history enable row level security;
drop policy if exists "remote_partner_card_history_select_member" on public.remote_partner_card_history;
create policy "remote_partner_card_history_select_member"
  on public.remote_partner_card_history for select to authenticated
  using (public.is_couple_member(couple_id));

grant select on table public.remote_partner_card_history to authenticated;
revoke all on table public.remote_partner_card_history from anon;

-- ---------------------------------------------------------- card management

create or replace function public.save_remote_partner_card(
  p_id uuid,
  p_text text,
  p_intensity text,
  p_active boolean default true,
  p_include_in_random boolean default true
)
returns public.remote_partner_cards
language plpgsql
security definer
set search_path = public
as $$
declare
  my_couple_id uuid;
  my_slot text;
  result public.remote_partner_cards;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_intensity not in ('romantic','bold','very_bold') then raise exception 'invalid intensity'; end if;
  if char_length(btrim(coalesce(p_text,''))) < 1 or char_length(btrim(p_text)) > 240 then
    raise exception 'invalid card text';
  end if;

  select m.couple_id, m.player_slot into my_couple_id, my_slot
  from public.couple_members m where m.user_id = auth.uid();
  if my_couple_id is null or my_slot is null then raise exception 'no couple'; end if;

  if p_id is null then
    insert into public.remote_partner_cards(couple_id, owner_user_id, owner_slot, text, intensity, active, include_in_random)
    values(my_couple_id, auth.uid(), my_slot, btrim(p_text), p_intensity, coalesce(p_active,true), coalesce(p_include_in_random,true))
    returning * into result;
  else
    update public.remote_partner_cards c
    set text = btrim(p_text), intensity = p_intensity,
        active = coalesce(p_active,true), include_in_random = coalesce(p_include_in_random,true)
    where c.id = p_id and c.couple_id = my_couple_id and c.owner_user_id = auth.uid()
    returning * into result;
    if result is null then raise exception 'card not found or not owned'; end if;
  end if;
  return result;
end;
$$;

create or replace function public.delete_remote_partner_card(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  my_couple_id uuid;
  deleted_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select m.couple_id into my_couple_id from public.couple_members m where m.user_id = auth.uid();
  if my_couple_id is null then raise exception 'no couple'; end if;
  delete from public.remote_partner_cards c
  where c.id = p_id and c.couple_id = my_couple_id and c.owner_user_id = auth.uid();
  get diagnostics deleted_count = row_count;
  return deleted_count > 0;
end;
$$;

-- ------------------------------------------------------------ deck helper

create or replace function public.remote_partner_card_candidate_ids(
  p_couple_id uuid,
  p_offered_ids uuid[],
  p_selected_night uuid[],
  p_viewer_slot text,
  p_source text default 'all',
  p_hand_size integer default 6
)
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  deck public.remote_partner_card_deck_state;
  candidates uuid[] := '{}'::uuid[];
  fresh_count integer;
  active_count integer;
  did_reset boolean := false;
begin
  if p_viewer_slot not in ('player1','player2') then raise exception 'invalid viewer slot'; end if;
  if p_source not in ('all','mine','partner') then raise exception 'invalid source'; end if;
  if p_hand_size < 1 or p_hand_size > 12 then raise exception 'invalid hand size'; end if;

  insert into public.remote_partner_card_deck_state(couple_id) values(p_couple_id)
  on conflict(couple_id) do nothing;

  select * into deck from public.remote_partner_card_deck_state
  where couple_id = p_couple_id for update;

  select count(*) into active_count
  from public.remote_partner_cards c
  where c.couple_id = p_couple_id and c.active and c.include_in_random;

  select count(*) into fresh_count
  from public.remote_partner_cards c
  where c.couple_id = p_couple_id and c.active and c.include_in_random
    and not (c.id = any(coalesce(deck.selected_ids,'{}'::uuid[])));

  if active_count > 0 and fresh_count = 0 then
    update public.remote_partner_card_deck_state
    set cycle = cycle + 1, selected_ids = '{}'::uuid[], updated_at = now()
    where couple_id = p_couple_id returning * into deck;
    did_reset := true;
  end if;

  select coalesce(array_agg(id), '{}'::uuid[]) into candidates
  from (
    select c.id
    from public.remote_partner_cards c
    where c.couple_id = p_couple_id and c.active and c.include_in_random
      and not (c.id = any(coalesce(deck.selected_ids,'{}'::uuid[])))
      and not (c.id = any(coalesce(p_offered_ids,'{}'::uuid[])))
      and not (c.id = any(coalesce(p_selected_night,'{}'::uuid[])))
      and (p_source = 'all' or (p_source = 'mine' and c.owner_slot = p_viewer_slot)
           or (p_source = 'partner' and c.owner_slot <> p_viewer_slot))
      and (not did_reset or active_count <= 1 or deck.last_selected_id is null or c.id <> deck.last_selected_id)
    order by random()
    limit p_hand_size
  ) q;

  if cardinality(candidates) = 0 and did_reset then
    select coalesce(array_agg(id), '{}'::uuid[]) into candidates
    from (
      select c.id
      from public.remote_partner_cards c
      where c.couple_id = p_couple_id and c.active and c.include_in_random
        and not (c.id = any(coalesce(deck.selected_ids,'{}'::uuid[])))
        and not (c.id = any(coalesce(p_offered_ids,'{}'::uuid[])))
        and not (c.id = any(coalesce(p_selected_night,'{}'::uuid[])))
        and (p_source = 'all' or (p_source = 'mine' and c.owner_slot = p_viewer_slot)
             or (p_source = 'partner' and c.owner_slot <> p_viewer_slot))
      order by random()
      limit p_hand_size
    ) q;
  end if;
  return candidates;
end;
$$;

revoke execute on function public.remote_partner_card_candidate_ids(uuid,uuid[],uuid[],text,text,integer) from public;

-- --------------------------------------------------------------- start night

create or replace function public.start_remote_partner_card_night(
  p_session_id uuid,
  p_expected_revision bigint,
  p_target_count integer,
  p_layout text,
  p_source text default 'all'
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  prefs jsonb;
  caller_slot text;
  candidates uuid[];
  night_id text := gen_random_uuid()::text;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_target_count not in (3,5,7,10) then raise exception 'invalid target count'; end if;
  if p_layout not in ('fan','grid','row','stack') then raise exception 'invalid layout'; end if;
  if p_source not in ('all','mine','partner') then raise exception 'invalid source'; end if;

  select * into s from public.remote_game_sessions where id = p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then raise exception 'not found or unauthorized'; end if;

  prefs := public.get_remote_preferences_status();
  if coalesce((prefs ->> 'bothSubmitted')::boolean,false) = false then raise exception 'remote preferences not ready'; end if;
  if not (coalesce(prefs -> 'mutualIds','[]'::jsonb) ? 'winner_command') then
    raise exception 'partner cards not mutually enabled';
  end if;

  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null then raise exception 'not a couple member'; end if;

  candidates := public.remote_partner_card_candidate_ids(s.couple_id,'{}'::uuid[],'{}'::uuid[],caller_slot,p_source,6);
  if cardinality(candidates) = 0 then raise exception 'no active partner cards'; end if;

  update public.remote_game_sessions
  set current_game='partner_cards', phase='choosing', current_player_slot=caller_slot,
      state=jsonb_build_object(
        'version',1,'game','partner_cards','nightId',night_id,'status','choosing',
        'targetCount',p_target_count,'turn',caller_slot,'layout',p_layout,'source',p_source,
        'offeredIds',to_jsonb(candidates),'candidateIds',to_jsonb(candidates),
        'selectedIds','[]'::jsonb,'executionIndex',0,'executions','[]'::jsonb
      ), revision=revision+1
  where id=p_session_id and status='active' and revision=p_expected_revision
    and public.is_couple_member(couple_id)
  returning * into result;
  if result is null then raise exception 'stale revision or not found'; end if;
  return result;
end;
$$;

-- ------------------------------------------------------------ deal / select

create or replace function public.deal_remote_partner_card_candidates(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text,
  p_source text default 'all'
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  offered uuid[];
  selected uuid[];
  candidates uuid[];
  result public.remote_game_sessions;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_source not in ('all','mine','partner') then raise exception 'invalid source'; end if;
  select * into s from public.remote_game_sessions where id=p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then raise exception 'not found or unauthorized'; end if;
  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'turn') then raise exception 'not your selection turn'; end if;
  if s.current_game <> 'partner_cards' or s.phase <> 'choosing' or (s.state ->> 'nightId') <> p_night_id then
    raise exception 'partner card night not choosing';
  end if;

  select coalesce(array_agg(value::uuid),'{}'::uuid[]) into offered
  from jsonb_array_elements_text(coalesce(s.state -> 'offeredIds','[]'::jsonb)) value;
  select coalesce(array_agg(value::uuid),'{}'::uuid[]) into selected
  from jsonb_array_elements_text(coalesce(s.state -> 'selectedIds','[]'::jsonb)) value;

  candidates := public.remote_partner_card_candidate_ids(s.couple_id,offered,selected,caller_slot,p_source,6);

  if cardinality(candidates)=0 and cardinality(selected)>0 then
    update public.remote_game_sessions
    set phase='ready', current_player_slot=null,
        state=state || jsonb_build_object('status','ready','source',p_source,'candidateIds','[]'::jsonb),
        revision=revision+1
    where id=p_session_id and status='active' and revision=p_expected_revision and public.is_couple_member(couple_id)
    returning * into result;
  else
    update public.remote_game_sessions
    set state=state || jsonb_build_object(
          'source',p_source,'candidateIds',to_jsonb(candidates),
          'offeredIds',coalesce(state -> 'offeredIds','[]'::jsonb) || to_jsonb(candidates)
        ), revision=revision+1
    where id=p_session_id and status='active' and revision=p_expected_revision and public.is_couple_member(couple_id)
    returning * into result;
  end if;
  if result is null then raise exception 'stale revision or not found'; end if;
  return result;
end;
$$;

create or replace function public.select_remote_partner_card(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text,
  p_card_id uuid
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  caller_slot text;
  next_slot text;
  selected jsonb;
  selected_count integer;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_game_sessions where id=p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then raise exception 'not found or unauthorized'; end if;
  caller_slot := public.remote_caller_slot(s.couple_id);
  if caller_slot is null or caller_slot <> (s.state ->> 'turn') then raise exception 'not your selection turn'; end if;
  if s.current_game <> 'partner_cards' or s.phase <> 'choosing' or (s.state ->> 'nightId') <> p_night_id then
    raise exception 'partner card night not choosing';
  end if;
  if not exists (
    select 1 from jsonb_array_elements_text(coalesce(s.state -> 'candidateIds','[]'::jsonb)) value
    where value::uuid = p_card_id
  ) then raise exception 'card not in current offer'; end if;

  selected := coalesce(s.state -> 'selectedIds','[]'::jsonb) || to_jsonb(p_card_id::text);
  selected_count := jsonb_array_length(selected);
  next_slot := case when caller_slot='player1' then 'player2' else 'player1' end;

  insert into public.remote_partner_card_deck_state(couple_id,selected_ids,last_selected_id)
  values(s.couple_id,array[p_card_id],p_card_id)
  on conflict(couple_id) do update set
    selected_ids=case when p_card_id=any(public.remote_partner_card_deck_state.selected_ids)
      then public.remote_partner_card_deck_state.selected_ids
      else array_append(public.remote_partner_card_deck_state.selected_ids,p_card_id) end,
    last_selected_id=p_card_id, updated_at=now();

  update public.remote_game_sessions
  set phase=case when selected_count >= (state ->> 'targetCount')::integer then 'ready' else 'choosing' end,
      current_player_slot=case when selected_count >= (state ->> 'targetCount')::integer then null else next_slot end,
      state=state || jsonb_build_object(
        'status',case when selected_count >= (state ->> 'targetCount')::integer then 'ready' else 'choosing' end,
        'turn',next_slot,'selectedIds',selected,'candidateIds','[]'::jsonb
      ), revision=revision+1
  where id=p_session_id and status='active' and revision=p_expected_revision
    and current_game='partner_cards' and phase='choosing' and public.is_couple_member(couple_id)
  returning * into result;
  if result is null then raise exception 'stale revision or not found'; end if;
  return result;
end;
$$;

-- --------------------------------------------------------------- execution

create or replace function public.start_remote_partner_card_execution(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare result public.remote_game_sessions;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.remote_game_sessions
  set phase='executing', current_player_slot=null,
      state=state || jsonb_build_object('status','executing','executionIndex',0),
      revision=revision+1
  where id=p_session_id and status='active' and revision=p_expected_revision
    and current_game='partner_cards' and phase='ready' and (state ->> 'nightId')=p_night_id
    and public.is_couple_member(couple_id)
  returning * into result;
  if result is null then raise exception 'stale revision or not found'; end if;
  return result;
end;
$$;

create or replace function public.finish_remote_partner_card(
  p_session_id uuid,
  p_expected_revision bigint,
  p_night_id text,
  p_outcome text,
  p_favorite boolean default false,
  p_repeat boolean default false
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_game_sessions;
  idx integer;
  selected_count integer;
  card_id uuid;
  executions jsonb;
  done boolean;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_outcome not in ('done','skip') then raise exception 'invalid outcome'; end if;
  select * into s from public.remote_game_sessions where id=p_session_id;
  if s is null or not public.is_couple_member(s.couple_id) then raise exception 'not found or unauthorized'; end if;
  if s.current_game <> 'partner_cards' or s.phase <> 'executing' or (s.state ->> 'nightId') <> p_night_id then
    raise exception 'partner card night not executing';
  end if;
  idx := coalesce((s.state ->> 'executionIndex')::integer,0);
  selected_count := jsonb_array_length(coalesce(s.state -> 'selectedIds','[]'::jsonb));
  select value::uuid into card_id
  from jsonb_array_elements_text(coalesce(s.state -> 'selectedIds','[]'::jsonb)) with ordinality x(value,ord)
  where ord=idx+1;
  if card_id is null then raise exception 'no active card'; end if;

  insert into public.remote_partner_card_history(
    couple_id,session_id,night_id,execution_index,card_id,outcome,favorite,repeat,recorded_by
  ) values(s.couple_id,s.id,p_night_id,idx,card_id,p_outcome,coalesce(p_favorite,false),coalesce(p_repeat,false),auth.uid())
  on conflict(session_id,night_id,execution_index) do nothing;

  executions := coalesce(s.state -> 'executions','[]'::jsonb) || jsonb_build_array(jsonb_build_object(
    'cardId',card_id::text,'outcome',p_outcome,'favorite',coalesce(p_favorite,false),
    'repeat',coalesce(p_repeat,false),'completedAt',now()
  ));
  done := idx+1 >= selected_count;

  update public.remote_game_sessions
  set phase=case when done then 'completed' else 'executing' end,
      state=state || jsonb_build_object(
        'status',case when done then 'completed' else 'executing' end,
        'executionIndex',idx+1,'executions',executions
      ), revision=revision+1
  where id=p_session_id and status='active' and revision=p_expected_revision
    and current_game='partner_cards' and phase='executing' and public.is_couple_member(couple_id)
  returning * into result;
  if result is null then raise exception 'stale revision or not found'; end if;
  return result;
end;
$$;

-- --------------------------------------------------------------- security

revoke execute on function public.save_remote_partner_card(uuid,text,text,boolean,boolean) from public;
revoke execute on function public.delete_remote_partner_card(uuid) from public;
revoke execute on function public.start_remote_partner_card_night(uuid,bigint,integer,text,text) from public;
revoke execute on function public.deal_remote_partner_card_candidates(uuid,bigint,text,text) from public;
revoke execute on function public.select_remote_partner_card(uuid,bigint,text,uuid) from public;
revoke execute on function public.start_remote_partner_card_execution(uuid,bigint,text) from public;
revoke execute on function public.finish_remote_partner_card(uuid,bigint,text,text,boolean,boolean) from public;

grant execute on function public.save_remote_partner_card(uuid,text,text,boolean,boolean) to authenticated;
grant execute on function public.delete_remote_partner_card(uuid) to authenticated;
grant execute on function public.start_remote_partner_card_night(uuid,bigint,integer,text,text) to authenticated;
grant execute on function public.deal_remote_partner_card_candidates(uuid,bigint,text,text) to authenticated;
grant execute on function public.select_remote_partner_card(uuid,bigint,text,uuid) to authenticated;
grant execute on function public.start_remote_partner_card_execution(uuid,bigint,text) to authenticated;
grant execute on function public.finish_remote_partner_card(uuid,bigint,text,text,boolean,boolean) to authenticated;
