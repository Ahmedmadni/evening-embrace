-- Phase 8B.3: generic remote-session sync foundation.
-- Depends on public.couples/couple_members and public.is_couple_member
-- (Phase 8B.2). No individual game is integrated here — `state` is a
-- game-agnostic jsonb blob until Phase 8B.4 defines per-game adapters.

create table if not exists public.remote_game_sessions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'cancelled')),
  current_player_slot text check (current_player_slot in ('player1', 'player2')),
  current_game text,
  phase text,
  state jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.remote_game_sessions enable row level security;

-- One active session per couple keeps resume semantics unambiguous.
create unique index if not exists remote_game_sessions_one_active_per_couple
  on public.remote_game_sessions (couple_id)
  where status = 'active';

drop trigger if exists remote_game_sessions_set_updated_at on public.remote_game_sessions;
create trigger remote_game_sessions_set_updated_at
  before update on public.remote_game_sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- RLS

drop policy if exists "remote_game_sessions_select_member" on public.remote_game_sessions;
create policy "remote_game_sessions_select_member"
  on public.remote_game_sessions for select
  to authenticated
  using (public.is_couple_member(couple_id));

-- No direct INSERT/UPDATE/DELETE policies: all mutations go through the
-- SECURITY DEFINER RPCs below, which derive couple_id from auth.uid()
-- rather than trusting client-supplied identity.

-- ---------------------------------------------------------- RPC surface

create or replace function public.create_or_resume_remote_session()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  my_couple_id uuid;
  member_count int;
  existing_id uuid;
  new_id uuid;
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

  select count(*) into member_count
  from public.couple_members m
  where m.couple_id = my_couple_id;

  if member_count < 2 then
    raise exception 'couple not fully linked';
  end if;

  -- Transaction-scoped advisory lock keyed on couple_id: two concurrent
  -- calls for the same couple serialize here, so the second call's
  -- SELECT below sees the first call's INSERT instead of racing it and
  -- hitting the partial unique index's unique_violation.
  perform pg_advisory_xact_lock(hashtextextended(my_couple_id::text, 0));

  select id into existing_id
  from public.remote_game_sessions
  where couple_id = my_couple_id and status = 'active';

  if existing_id is not null then
    return existing_id;
  end if;

  insert into public.remote_game_sessions (couple_id, created_by, current_player_slot)
  values (my_couple_id, auth.uid(), 'player1')
  returning id into new_id;

  return new_id;
end;
$$;

create or replace function public.get_active_remote_session()
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  my_couple_id uuid;
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    return null;
  end if;

  select m.couple_id into my_couple_id
  from public.couple_members m
  where m.user_id = auth.uid();

  if my_couple_id is null then
    return null;
  end if;

  select * into result
  from public.remote_game_sessions
  where couple_id = my_couple_id and status = 'active'
  limit 1;

  return result;
end;
$$;

-- Narrow, game-agnostic optimistic-concurrency update. Any of the
-- next_* arguments left null keeps the current column value.
create or replace function public.update_remote_session(
  session_id uuid,
  expected_revision bigint,
  next_current_player_slot text default null,
  next_current_game text default null,
  next_phase text default null,
  next_state jsonb default null
)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if next_current_player_slot is not null and next_current_player_slot not in ('player1', 'player2') then
    raise exception 'invalid player slot';
  end if;

  update public.remote_game_sessions s
  set
    current_player_slot = coalesce(next_current_player_slot, s.current_player_slot),
    current_game = coalesce(next_current_game, s.current_game),
    phase = coalesce(next_phase, s.phase),
    state = coalesce(next_state, s.state),
    revision = s.revision + 1
  where s.id = session_id
    and s.status = 'active'
    and s.revision = expected_revision
    and public.is_couple_member(s.couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.complete_remote_session(session_id uuid, expected_revision bigint)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  update public.remote_game_sessions s
  set status = 'completed', completed_at = now(), revision = s.revision + 1
  where s.id = session_id
    and s.status = 'active'
    and s.revision = expected_revision
    and public.is_couple_member(s.couple_id)
  returning * into result;

  if result is null then
    raise exception 'stale revision or not found';
  end if;

  return result;
end;
$$;

create or replace function public.cancel_remote_session(session_id uuid)
returns public.remote_game_sessions
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.remote_game_sessions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  update public.remote_game_sessions s
  set status = 'cancelled', revision = s.revision + 1
  where s.id = session_id
    and s.status = 'active'
    and public.is_couple_member(s.couple_id)
  returning * into result;

  if result is null then
    -- Idempotent for the caller's own couple only: re-check membership
    -- explicitly so this fallback can never return another couple's row
    -- (this function is SECURITY DEFINER and would otherwise bypass RLS).
    select * into result
    from public.remote_game_sessions s
    where s.id = session_id
      and public.is_couple_member(s.couple_id);
  end if;

  return result;
end;
$$;

revoke execute on function public.create_or_resume_remote_session() from public;
revoke execute on function public.get_active_remote_session() from public;
revoke execute on function public.update_remote_session(uuid, bigint, text, text, text, jsonb) from public;
revoke execute on function public.complete_remote_session(uuid, bigint) from public;
revoke execute on function public.cancel_remote_session(uuid) from public;

grant execute on function public.create_or_resume_remote_session() to authenticated;
grant execute on function public.get_active_remote_session() to authenticated;
grant execute on function public.update_remote_session(uuid, bigint, text, text, text, jsonb) to authenticated;
grant execute on function public.complete_remote_session(uuid, bigint) to authenticated;
grant execute on function public.cancel_remote_session(uuid) to authenticated;

-- ------------------------------------------------------------- Realtime
--
-- Enabling Realtime on a table requires adding it to the
-- supabase_realtime publication, which is project-level state (not
-- something a fresh migration should assume ownership of / recreate
-- unconditionally). Run once, manually, against the live project:
--
--   alter publication supabase_realtime add table public.remote_game_sessions;
--
-- Postgres has no idempotent "add table if not already in publication"
-- syntax, so this is documented rather than embedded as a brittle
-- migration statement. The client subscribes filtered by session id
-- (see src/lib/remote/remoteSession.ts), so RLS still governs who can
-- read the payloads regardless of publication membership.
