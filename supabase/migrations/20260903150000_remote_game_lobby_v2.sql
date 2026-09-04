-- R7: shared, consent-aware game lobby for Remote Session V2.
-- A proposal is not final until both players confirm the same proposal version.
-- Changing the proposed game invalidates the other player's previous confirmation.

create table if not exists public.remote_night_game_lobby_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  proposed_game text check (proposed_game in ('board','know_me','truth','dare','positions','commands','mixed')),
  proposed_by uuid references auth.users(id) on delete set null,
  proposal_version bigint not null default 0 check (proposal_version >= 0),
  player1_confirmed boolean not null default false,
  player2_confirmed boolean not null default false,
  locked_game text check (locked_game in ('board','know_me','truth','dare','positions','commands','mixed')),
  updated_at timestamptz not null default now(),
  check (locked_game is null or locked_game = proposed_game)
);

alter table public.remote_night_game_lobby_v2 enable row level security;
revoke all on table public.remote_night_game_lobby_v2 from anon;
revoke all on table public.remote_night_game_lobby_v2 from authenticated;

drop trigger if exists remote_night_game_lobby_v2_set_updated_at
  on public.remote_night_game_lobby_v2;
create trigger remote_night_game_lobby_v2_set_updated_at
  before update on public.remote_night_game_lobby_v2
  for each row execute function public.set_updated_at();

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
  result text[] := array['board']::text[];
begin
  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  if s.id is null then raise exception 'remote night not found'; end if;

  select coalesce(array_agg(value::text),array[]::text[])
  into mutual_ids
  from jsonb_array_elements_text(
    coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb)
  );

  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids) then
    result := array_append(result,'know_me');
  end if;

  if 'deep_questions'=any(mutual_ids) then
    result := array_append(result,'truth');
  end if;

  if 'light_dares'=any(mutual_ids) or 'bold_dares'=any(mutual_ids) then
    result := array_append(result,'dare');
  end if;

  if 'private_rewards'=any(mutual_ids) then
    result := array_append(result,'positions');
  end if;

  if 'winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids) then
    result := array_append(result,'commands');
  end if;

  if 'private_rewards'=any(mutual_ids)
     and ('winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids)) then
    result := array_append(result,'mixed');
  end if;

  return result;
end;
$$;

revoke execute on function public.remote_game_lobby_allowed_ids_v2(uuid) from public;

create or replace function public.assert_remote_game_lobby_ready_v2(p_session_id uuid)
returns public.remote_night_sessions_v2
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  command_ready_count integer;
  night_ready_count integer;
begin
  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase not in ('game_lobby','game_selected') then raise exception 'game lobby is not ready'; end if;

  select count(*) into command_ready_count
  from public.remote_night_command_prep
  where session_id=s.id and ready=true;

  select count(*) into night_ready_count
  from public.remote_night_readiness_v2
  where session_id=s.id and guidance_acknowledged=true and ready=true;

  if command_ready_count <> 2 or night_ready_count <> 2 then
    raise exception 'night preparation is incomplete';
  end if;

  return s;
end;
$$;

revoke execute on function public.assert_remote_game_lobby_ready_v2(uuid) from public;

create or replace function public.sync_remote_game_lobby_v2(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  l public.remote_night_game_lobby_v2;
  proposer_slot text := null;
  both_confirmed boolean := false;
  next_phase text := 'game_lobby';
begin
  select * into l
  from public.remote_night_game_lobby_v2
  where session_id=p_session_id;

  if l.session_id is not null then
    select case
      when l.proposed_by=s.player1_id then 'player1'
      when l.proposed_by=s.player2_id then 'player2'
      else null
    end
    into proposer_slot
    from public.remote_night_sessions_v2 s
    where s.id=p_session_id;

    both_confirmed := l.proposed_game is not null
      and l.player1_confirmed
      and l.player2_confirmed;

    if both_confirmed then next_phase := 'game_selected'; end if;
  end if;

  update public.remote_night_sessions_v2 s
  set phase=next_phase,
      state=jsonb_set(
        coalesce(s.state,'{}'::jsonb),
        '{gameLobby}',
        jsonb_build_object(
          'proposedGame',l.proposed_game,
          'proposedBySlot',proposer_slot,
          'proposalVersion',coalesce(l.proposal_version,0),
          'player1Confirmed',coalesce(l.player1_confirmed,false),
          'player2Confirmed',coalesce(l.player2_confirmed,false),
          'bothConfirmed',both_confirmed,
          'lockedGame',case when both_confirmed then l.proposed_game else null end
        ),
        true
      ),
      revision=s.revision+1
  where s.id=p_session_id;
end;
$$;

revoke execute on function public.sync_remote_game_lobby_v2(uuid) from public;

create or replace function public.get_remote_game_lobby_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  my_slot text;
  proposer_slot text := null;
  my_confirmed boolean := false;
  partner_confirmed boolean := false;
  both_confirmed boolean := false;
  allowed_ids text[];
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  s := public.assert_remote_game_lobby_ready_v2(p_session_id);
  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);

  select * into l
  from public.remote_night_game_lobby_v2
  where session_id=s.id;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;

  if l.session_id is not null then
    proposer_slot := case
      when l.proposed_by=s.player1_id then 'player1'
      when l.proposed_by=s.player2_id then 'player2'
      else null
    end;

    if my_slot='player1' then
      my_confirmed := l.player1_confirmed;
      partner_confirmed := l.player2_confirmed;
    else
      my_confirmed := l.player2_confirmed;
      partner_confirmed := l.player1_confirmed;
    end if;

    both_confirmed := l.proposed_game is not null
      and l.player1_confirmed
      and l.player2_confirmed;
  end if;

  return jsonb_build_object(
    'sessionId',s.id,
    'phase',s.phase,
    'mySlot',my_slot,
    'allowedGameIds',to_jsonb(allowed_ids),
    'proposedGame',l.proposed_game,
    'proposedBySlot',proposer_slot,
    'proposedByMe',l.proposed_by=auth.uid(),
    'proposalVersion',coalesce(l.proposal_version,0),
    'myConfirmed',my_confirmed,
    'partnerConfirmed',partner_confirmed,
    'bothConfirmed',both_confirmed,
    'lockedGame',case when both_confirmed then l.proposed_game else null end
  );
end;
$$;

create or replace function public.propose_remote_game_v2(
  p_session_id uuid,
  p_game_id text
)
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
  if p_game_id not in ('board','know_me','truth','dare','positions','commands','mixed') then
    raise exception 'invalid game';
  end if;

  s := public.assert_remote_game_lobby_ready_v2(p_session_id);
  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);
  if not (p_game_id=any(allowed_ids)) then raise exception 'game not allowed by mutual preferences'; end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;

  insert into public.remote_night_game_lobby_v2(
    session_id,proposed_game,proposed_by,proposal_version,
    player1_confirmed,player2_confirmed,locked_game
  ) values(
    s.id,p_game_id,auth.uid(),1,
    my_slot='player1',my_slot='player2',null
  )
  on conflict(session_id) do update set
    proposed_game=excluded.proposed_game,
    proposed_by=excluded.proposed_by,
    proposal_version=public.remote_night_game_lobby_v2.proposal_version+1,
    player1_confirmed=(my_slot='player1'),
    player2_confirmed=(my_slot='player2'),
    locked_game=null;

  perform public.sync_remote_game_lobby_v2(s.id);
  return public.get_remote_game_lobby_v2(s.id);
end;
$$;

create or replace function public.confirm_remote_game_v2(
  p_session_id uuid,
  p_proposal_version bigint,
  p_confirm boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  allowed_ids text[];
  my_slot text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  s := public.assert_remote_game_lobby_ready_v2(p_session_id);

  select * into l
  from public.remote_night_game_lobby_v2
  where session_id=s.id
  for update;

  if l.session_id is null or l.proposed_game is null then raise exception 'no game proposal'; end if;
  if l.proposal_version <> p_proposal_version then raise exception 'game proposal changed'; end if;

  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);
  if not (l.proposed_game=any(allowed_ids)) then raise exception 'game not allowed by mutual preferences'; end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;

  update public.remote_night_game_lobby_v2
  set player1_confirmed=case when my_slot='player1' then coalesce(p_confirm,false) else player1_confirmed end,
      player2_confirmed=case when my_slot='player2' then coalesce(p_confirm,false) else player2_confirmed end,
      locked_game=null
  where session_id=s.id;

  select * into l
  from public.remote_night_game_lobby_v2
  where session_id=s.id;

  if l.player1_confirmed and l.player2_confirmed then
    update public.remote_night_game_lobby_v2
    set locked_game=proposed_game
    where session_id=s.id;
  end if;

  perform public.sync_remote_game_lobby_v2(s.id);
  return public.get_remote_game_lobby_v2(s.id);
end;
$$;

revoke execute on function public.get_remote_game_lobby_v2(uuid) from public;
revoke execute on function public.propose_remote_game_v2(uuid,text) from public;
revoke execute on function public.confirm_remote_game_v2(uuid,bigint,boolean) from public;

grant execute on function public.get_remote_game_lobby_v2(uuid) to authenticated;
grant execute on function public.propose_remote_game_v2(uuid,text) to authenticated;
grant execute on function public.confirm_remote_game_v2(uuid,bigint,boolean) to authenticated;
