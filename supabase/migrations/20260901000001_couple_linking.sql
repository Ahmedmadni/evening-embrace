-- Phase 8B.2: couple linking + invitation foundation.
-- Depends on public.profiles (Phase 8B.1). Local/same-phone gameplay is untouched.

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.couples enable row level security;

create table if not exists public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  player_slot text not null check (player_slot in ('player1', 'player2')),
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id),
  unique (couple_id, player_slot),
  -- One active couple per user: simplifies remote session ownership until
  -- multi-couple support is an explicit product requirement.
  unique (user_id)
);

alter table public.couple_members enable row level security;

create table if not exists public.couple_invitations (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  invitee_email text,
  invite_code text not null unique default encode(gen_random_bytes(16), 'hex'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz
);

alter table public.couple_invitations enable row level security;

create unique index if not exists couple_invitations_one_pending_per_couple
  on public.couple_invitations (couple_id)
  where status = 'pending';

-- ------------------------------------------------------ membership helper
--
-- SECURITY DEFINER + a fixed search_path lets this run outside RLS, so
-- policies can call it without re-entering RLS on couple_members (which
-- would otherwise self-reference and recurse).

create or replace function public.is_couple_member(target_couple_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.couple_members m
    where m.couple_id = target_couple_id and m.user_id = auth.uid()
  );
$$;

revoke execute on function public.is_couple_member(uuid) from public;
grant execute on function public.is_couple_member(uuid) to authenticated;

-- ---------------------------------------------------------------- RLS

drop policy if exists "couples_select_member" on public.couples;
create policy "couples_select_member"
  on public.couples for select
  to authenticated
  using (public.is_couple_member(id));

-- No direct INSERT/UPDATE policies: couples are only created/mutated
-- through the SECURITY DEFINER RPCs below.

drop policy if exists "couple_members_select_own_couple" on public.couple_members;
create policy "couple_members_select_own_couple"
  on public.couple_members for select
  to authenticated
  using (public.is_couple_member(couple_id));

drop policy if exists "couple_invitations_select_own" on public.couple_invitations;
create policy "couple_invitations_select_own"
  on public.couple_invitations for select
  to authenticated
  using (
    inviter_id = auth.uid()
    or public.is_couple_member(couple_id)
  );

-- Acceptance happens exclusively via accept_couple_invitation(); invitees
-- never get a SELECT policy keyed on email, so an invite code cannot be
-- used to enumerate invitations by guessing emails.

-- ---------------------------------------------------------- RPC surface

create or replace function public.create_couple()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_couple_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  if exists (select 1 from public.couple_members where user_id = auth.uid()) then
    raise exception 'already in a couple';
  end if;

  insert into public.couples (created_by) values (auth.uid())
  returning id into new_couple_id;

  insert into public.couple_members (couple_id, user_id, player_slot)
  values (new_couple_id, auth.uid(), 'player1');

  return new_couple_id;
end;
$$;

create or replace function public.create_couple_invitation(invitee_email text default null)
returns table (invite_code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  target_couple_id uuid;
  member_count int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select m.couple_id into target_couple_id
  from public.couple_members m
  where m.user_id = auth.uid();

  if target_couple_id is null then
    raise exception 'no couple';
  end if;

  select count(*) into member_count
  from public.couple_members m
  where m.couple_id = target_couple_id;

  if member_count >= 2 then
    raise exception 'couple already full';
  end if;

  update public.couple_invitations
  set status = 'cancelled'
  where couple_id = target_couple_id and status = 'pending';

  return query
    insert into public.couple_invitations (couple_id, inviter_id, invitee_email)
    values (target_couple_id, auth.uid(), invitee_email)
    returning couple_invitations.invite_code, couple_invitations.expires_at;
end;
$$;

create or replace function public.accept_couple_invitation(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv record;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select * into inv
  from public.couple_invitations
  where invite_code = code
  for update;

  if inv is null then
    raise exception 'invalid invitation';
  end if;

  if inv.status <> 'pending' then
    raise exception 'invitation not available';
  end if;

  -- Not persisted here: raising inside this transaction would roll back
  -- any update anyway. Rejecting is sufficient; a status flip to
  -- 'expired' can be swept by a separate job later if ever needed.
  if inv.expires_at < now() then
    raise exception 'invitation expired';
  end if;

  if inv.inviter_id = auth.uid() then
    raise exception 'cannot accept own invitation';
  end if;

  if exists (select 1 from public.couple_members where user_id = auth.uid()) then
    raise exception 'already in a couple';
  end if;

  if exists (
    select 1 from public.couple_members
    where couple_id = inv.couple_id and player_slot = 'player2'
  ) then
    raise exception 'couple already full';
  end if;

  insert into public.couple_members (couple_id, user_id, player_slot)
  values (inv.couple_id, auth.uid(), 'player2');

  update public.couple_invitations
  set status = 'accepted', accepted_at = now()
  where id = inv.id;

  return inv.couple_id;
end;
$$;

create or replace function public.get_my_couple()
returns table (
  couple_id uuid,
  player_slot text,
  partner_id uuid,
  pending_invite_code text,
  pending_invite_expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  return query
    select
      m.couple_id,
      m.player_slot,
      (select p.user_id from public.couple_members p
        where p.couple_id = m.couple_id and p.user_id <> auth.uid() limit 1),
      (select i.invite_code from public.couple_invitations i
        where i.couple_id = m.couple_id and i.status = 'pending' limit 1),
      (select i.expires_at from public.couple_invitations i
        where i.couple_id = m.couple_id and i.status = 'pending' limit 1)
    from public.couple_members m
    where m.user_id = auth.uid();
end;
$$;

create or replace function public.get_couple_summary(target_couple_id uuid)
returns table (user_id uuid, display_name text, avatar_url text, player_slot text)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  if not exists (
    select 1 from public.couple_members m
    where m.couple_id = target_couple_id and m.user_id = auth.uid()
  ) then
    raise exception 'not a member of this couple';
  end if;

  return query
    select p.id, p.display_name, p.avatar_url, m.player_slot
    from public.couple_members m
    join public.profiles p on p.id = m.user_id
    where m.couple_id = target_couple_id;
end;
$$;

revoke execute on function public.create_couple() from public;
revoke execute on function public.create_couple_invitation(text) from public;
revoke execute on function public.accept_couple_invitation(text) from public;
revoke execute on function public.get_my_couple() from public;
revoke execute on function public.get_couple_summary(uuid) from public;

grant execute on function public.create_couple() to authenticated;
grant execute on function public.create_couple_invitation(text) to authenticated;
grant execute on function public.accept_couple_invitation(text) to authenticated;
grant execute on function public.get_my_couple() to authenticated;
grant execute on function public.get_couple_summary(uuid) to authenticated;

drop trigger if exists couples_set_updated_at on public.couples;
create trigger couples_set_updated_at
  before update on public.couples
  for each row execute function public.set_updated_at();
