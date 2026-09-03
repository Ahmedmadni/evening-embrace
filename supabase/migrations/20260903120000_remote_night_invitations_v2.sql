-- R4: friend-based online night invitations + Remote Session V2 foundation.
-- Additive only. Legacy couple-based remote_game_sessions stay untouched until R8.

create table if not exists public.remote_night_invitations (
  id uuid primary key default gen_random_uuid(),
  friendship_id uuid not null references public.friendships (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  invitee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours'),
  responded_at timestamptz,
  check (inviter_id <> invitee_id)
);

alter table public.remote_night_invitations enable row level security;
alter table public.remote_night_invitations replica identity full;

create unique index if not exists remote_night_invitations_one_pending_per_friendship
  on public.remote_night_invitations (friendship_id)
  where status = 'pending';

create index if not exists remote_night_invitations_invitee_status_idx
  on public.remote_night_invitations (invitee_id, status, created_at desc);

create index if not exists remote_night_invitations_inviter_status_idx
  on public.remote_night_invitations (inviter_id, status, created_at desc);

drop trigger if exists remote_night_invitations_set_updated_at on public.remote_night_invitations;
create trigger remote_night_invitations_set_updated_at
  before update on public.remote_night_invitations
  for each row execute function public.set_updated_at();

create table if not exists public.remote_night_sessions_v2 (
  id uuid primary key default gen_random_uuid(),
  friendship_id uuid not null references public.friendships (id) on delete restrict,
  invitation_id uuid not null unique references public.remote_night_invitations (id) on delete restrict,
  created_by uuid not null references auth.users (id) on delete restrict,
  player1_id uuid not null references auth.users (id) on delete restrict,
  player2_id uuid not null references auth.users (id) on delete restrict,
  status text not null default 'lobby'
    check (status in ('lobby', 'active', 'completed', 'cancelled')),
  current_game text,
  phase text,
  state jsonb not null default '{}'::jsonb,
  revision bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  check (player1_id <> player2_id)
);

alter table public.remote_night_sessions_v2 enable row level security;
alter table public.remote_night_sessions_v2 replica identity full;

create unique index if not exists remote_night_sessions_v2_one_open_per_friendship
  on public.remote_night_sessions_v2 (friendship_id)
  where status in ('lobby', 'active');

create index if not exists remote_night_sessions_v2_player1_status_idx
  on public.remote_night_sessions_v2 (player1_id, status, created_at desc);

create index if not exists remote_night_sessions_v2_player2_status_idx
  on public.remote_night_sessions_v2 (player2_id, status, created_at desc);

drop trigger if exists remote_night_sessions_v2_set_updated_at on public.remote_night_sessions_v2;
create trigger remote_night_sessions_v2_set_updated_at
  before update on public.remote_night_sessions_v2
  for each row execute function public.set_updated_at();

-- Participant-only reads. All writes go through SECURITY DEFINER RPCs.
drop policy if exists "remote_night_invitations_select_participant" on public.remote_night_invitations;
create policy "remote_night_invitations_select_participant"
  on public.remote_night_invitations for select
  to authenticated
  using (auth.uid() in (inviter_id, invitee_id));

drop policy if exists "remote_night_sessions_v2_select_participant" on public.remote_night_sessions_v2;
create policy "remote_night_sessions_v2_select_participant"
  on public.remote_night_sessions_v2 for select
  to authenticated
  using (auth.uid() in (player1_id, player2_id));

revoke all on table public.remote_night_invitations from anon;
revoke all on table public.remote_night_sessions_v2 from anon;
grant select on table public.remote_night_invitations to authenticated;
grant select on table public.remote_night_sessions_v2 to authenticated;

create or replace function public.send_remote_night_invitation(p_friendship_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  f public.friendships;
  target_user_id uuid;
  pending_id uuid;
  result_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into f
  from public.friendships
  where id = p_friendship_id
    and status = 'accepted'
    and auth.uid() in (requester_id, addressee_id)
  for update;

  if f.id is null then
    raise exception 'accepted friendship not found';
  end if;

  target_user_id := case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end;

  if exists (
    select 1 from public.remote_night_sessions_v2 s
    where s.status in ('lobby', 'active')
      and (auth.uid() in (s.player1_id, s.player2_id)
           or target_user_id in (s.player1_id, s.player2_id))
  ) then
    raise exception 'player already in active night';
  end if;

  update public.remote_night_invitations i
  set status = 'expired', responded_at = now()
  where i.friendship_id = p_friendship_id
    and i.status = 'pending'
    and i.expires_at <= now();

  select i.id into pending_id
  from public.remote_night_invitations i
  where i.friendship_id = p_friendship_id
    and i.status = 'pending'
  limit 1;

  if pending_id is not null then
    return pending_id;
  end if;

  insert into public.remote_night_invitations (friendship_id, inviter_id, invitee_id)
  values (p_friendship_id, auth.uid(), target_user_id)
  returning id into result_id;

  return result_id;
end;
$$;

create or replace function public.respond_remote_night_invitation(
  p_invitation_id uuid,
  p_accept boolean
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.remote_night_invitations;
  f public.friendships;
  first_user text;
  second_user text;
  existing_id uuid;
  session_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into inv
  from public.remote_night_invitations
  where id = p_invitation_id
    and invitee_id = auth.uid()
    and status = 'pending'
  for update;

  if inv.id is null then
    raise exception 'night invitation not available';
  end if;

  if inv.expires_at <= now() then
    update public.remote_night_invitations
    set status = 'expired', responded_at = now()
    where id = inv.id;
    return null;
  end if;

  if not p_accept then
    update public.remote_night_invitations
    set status = 'declined', responded_at = now()
    where id = inv.id;
    return null;
  end if;

  select * into f
  from public.friendships
  where id = inv.friendship_id
    and status = 'accepted';

  if f.id is null
     or not (inv.inviter_id in (f.requester_id, f.addressee_id)
             and inv.invitee_id in (f.requester_id, f.addressee_id)) then
    raise exception 'friendship no longer available';
  end if;

  -- Every acceptance locks both participant identities in lexical order.
  -- This serializes simultaneous accepts across different friendships and
  -- guarantees a user cannot enter two open online nights concurrently.
  first_user := least(inv.inviter_id::text, inv.invitee_id::text);
  second_user := greatest(inv.inviter_id::text, inv.invitee_id::text);
  perform pg_advisory_xact_lock(hashtextextended('remote-night-user:' || first_user, 0));
  perform pg_advisory_xact_lock(hashtextextended('remote-night-user:' || second_user, 0));

  select s.id into existing_id
  from public.remote_night_sessions_v2 s
  where s.status in ('lobby', 'active')
    and (
      inv.inviter_id in (s.player1_id, s.player2_id)
      or inv.invitee_id in (s.player1_id, s.player2_id)
    )
  limit 1;

  if existing_id is not null then
    raise exception 'player already in active night';
  end if;

  insert into public.remote_night_sessions_v2 (
    friendship_id,
    invitation_id,
    created_by,
    player1_id,
    player2_id,
    status,
    phase
  ) values (
    inv.friendship_id,
    inv.id,
    inv.inviter_id,
    inv.inviter_id,
    inv.invitee_id,
    'lobby',
    'night_preparation'
  )
  returning id into session_id;

  update public.remote_night_invitations
  set status = 'accepted', responded_at = now()
  where id = inv.id;

  return session_id;
end;
$$;

create or replace function public.cancel_remote_night_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  update public.remote_night_invitations i
  set status = 'cancelled', responded_at = now()
  where i.id = p_invitation_id
    and i.inviter_id = auth.uid()
    and i.status = 'pending';

  if not found then raise exception 'night invitation not cancellable'; end if;
  return true;
end;
$$;

create or replace function public.get_my_remote_night_invitations()
returns table (
  invitation_id uuid,
  friendship_id uuid,
  other_user_id uuid,
  other_public_id text,
  other_display_name text,
  other_avatar_url text,
  direction text,
  status text,
  created_at timestamptz,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;

  update public.remote_night_invitations i
  set status = 'expired', responded_at = now()
  where i.status = 'pending'
    and i.expires_at <= now()
    and auth.uid() in (i.inviter_id, i.invitee_id);

  return query
    select
      i.id,
      i.friendship_id,
      case when i.inviter_id = auth.uid() then i.invitee_id else i.inviter_id end,
      p.public_id,
      p.display_name,
      p.avatar_url,
      case when i.inviter_id = auth.uid() then 'outgoing' else 'incoming' end,
      i.status,
      i.created_at,
      i.expires_at
    from public.remote_night_invitations i
    join public.profiles p
      on p.id = case when i.inviter_id = auth.uid() then i.invitee_id else i.inviter_id end
    where auth.uid() in (i.inviter_id, i.invitee_id)
      and i.status = 'pending'
    order by i.created_at desc;
end;
$$;

create or replace function public.get_my_open_remote_night_session_v2()
returns table (
  session_id uuid,
  friendship_id uuid,
  invitation_id uuid,
  my_slot text,
  partner_user_id uuid,
  partner_public_id text,
  partner_display_name text,
  partner_avatar_url text,
  status text,
  phase text,
  current_game text,
  revision bigint,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select
    s.id,
    s.friendship_id,
    s.invitation_id,
    case when s.player1_id = auth.uid() then 'player1' else 'player2' end,
    case when s.player1_id = auth.uid() then s.player2_id else s.player1_id end,
    p.public_id,
    p.display_name,
    p.avatar_url,
    s.status,
    s.phase,
    s.current_game,
    s.revision,
    s.created_at
  from public.remote_night_sessions_v2 s
  join public.profiles p
    on p.id = case when s.player1_id = auth.uid() then s.player2_id else s.player1_id end
  where auth.uid() is not null
    and auth.uid() in (s.player1_id, s.player2_id)
    and s.status in ('lobby', 'active')
  order by s.created_at desc
  limit 1;
$$;

create or replace function public.cancel_remote_night_session_v2(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  update public.remote_night_sessions_v2 s
  set status = 'cancelled', revision = s.revision + 1
  where s.id = p_session_id
    and s.status in ('lobby', 'active')
    and auth.uid() in (s.player1_id, s.player2_id);

  if not found then raise exception 'remote night not cancellable'; end if;
  return true;
end;
$$;

revoke execute on function public.send_remote_night_invitation(uuid) from public;
revoke execute on function public.respond_remote_night_invitation(uuid, boolean) from public;
revoke execute on function public.cancel_remote_night_invitation(uuid) from public;
revoke execute on function public.get_my_remote_night_invitations() from public;
revoke execute on function public.get_my_open_remote_night_session_v2() from public;
revoke execute on function public.cancel_remote_night_session_v2(uuid) from public;

grant execute on function public.send_remote_night_invitation(uuid) to authenticated;
grant execute on function public.respond_remote_night_invitation(uuid, boolean) to authenticated;
grant execute on function public.cancel_remote_night_invitation(uuid) to authenticated;
grant execute on function public.get_my_remote_night_invitations() to authenticated;
grant execute on function public.get_my_open_remote_night_session_v2() to authenticated;
grant execute on function public.cancel_remote_night_session_v2(uuid) to authenticated;

-- Realtime: invitation notifications + accepted session visibility.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'remote_night_invitations'
  ) then
    alter publication supabase_realtime add table public.remote_night_invitations;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'remote_night_sessions_v2'
  ) then
    alter publication supabase_realtime add table public.remote_night_sessions_v2;
  end if;
end $$;
