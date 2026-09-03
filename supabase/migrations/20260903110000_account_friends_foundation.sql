-- R1-R2: account-first public identity + many-to-many friends foundation.
-- This is additive: legacy couples remain untouched until Remote V2 migration.

alter table public.profiles
  add column if not exists public_id text;

create or replace function public.generate_after_hours_public_id()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
begin
  loop
    candidate := 'AH-' || upper(substr(encode(extensions.gen_random_bytes(5), 'hex'), 1, 8));
    exit when not exists (
      select 1 from public.profiles p where p.public_id = candidate
    );
  end loop;
  return candidate;
end;
$$;

revoke execute on function public.generate_after_hours_public_id() from public;

alter table public.profiles
  alter column public_id set default public.generate_after_hours_public_id();

update public.profiles
set public_id = public.generate_after_hours_public_id()
where public_id is null;

create unique index if not exists profiles_public_id_unique
  on public.profiles (public_id);

alter table public.profiles
  alter column public_id set not null;

alter table public.profiles
  drop constraint if exists profiles_public_id_format;

alter table public.profiles
  add constraint profiles_public_id_format
  check (public_id ~ '^AH-[0-9A-F]{8}$');

-- Existing auth trigger now relies on the public_id default, so Google name,
-- avatar and email stay sourced from auth metadata while the shareable ID is
-- generated server-side and never exposes auth.users.id.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url, email)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url',
    new.email
  )
  on conflict (id) do update
  set display_name = coalesce(excluded.display_name, public.profiles.display_name),
      avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
      email = coalesce(excluded.email, public.profiles.email);
  return new;
end;
$$;

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'blocked')),
  blocked_by uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester_id <> addressee_id),
  check ((status = 'blocked') = (blocked_by is not null)),
  check (blocked_by is null or blocked_by in (requester_id, addressee_id))
);

alter table public.friendships enable row level security;
alter table public.friendships replica identity full;

create unique index if not exists friendships_one_pair
  on public.friendships (
    least(requester_id, addressee_id),
    greatest(requester_id, addressee_id)
  );

create index if not exists friendships_requester_status_idx
  on public.friendships (requester_id, status);

create index if not exists friendships_addressee_status_idx
  on public.friendships (addressee_id, status);

drop trigger if exists friendships_set_updated_at on public.friendships;
create trigger friendships_set_updated_at
  before update on public.friendships
  for each row execute function public.set_updated_at();

drop policy if exists "friendships_select_participant" on public.friendships;
create policy "friendships_select_participant"
  on public.friendships for select
  to authenticated
  using (auth.uid() in (requester_id, addressee_id));

revoke all on table public.friendships from anon;
grant select on table public.friendships to authenticated;

create or replace function public.lookup_player_by_public_id(p_public_id text)
returns table (
  user_id uuid,
  public_id text,
  display_name text,
  avatar_url text
)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  return query
    select p.id, p.public_id, p.display_name, p.avatar_url
    from public.profiles p
    where p.public_id = upper(btrim(p_public_id))
      and p.id <> auth.uid()
    limit 1;
end;
$$;

create or replace function public.send_friend_request(p_public_id text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target_user_id uuid;
  existing public.friendships;
  result_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select p.id into target_user_id
  from public.profiles p
  where p.public_id = upper(btrim(p_public_id));

  if target_user_id is null then
    raise exception 'player not found';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'cannot add yourself';
  end if;

  select f.* into existing
  from public.friendships f
  where least(f.requester_id, f.addressee_id) = least(auth.uid(), target_user_id)
    and greatest(f.requester_id, f.addressee_id) = greatest(auth.uid(), target_user_id)
  for update;

  if existing.id is not null then
    if existing.status = 'accepted' then
      return existing.id;
    elsif existing.status = 'blocked' then
      raise exception 'friend request unavailable';
    elsif existing.status = 'pending' then
      raise exception 'friend request already pending';
    else
      update public.friendships f
      set requester_id = auth.uid(),
          addressee_id = target_user_id,
          status = 'pending',
          blocked_by = null,
          accepted_at = null
      where f.id = existing.id
      returning f.id into result_id;
      return result_id;
    end if;
  end if;

  insert into public.friendships (requester_id, addressee_id)
  values (auth.uid(), target_user_id)
  returning id into result_id;

  return result_id;
end;
$$;

create or replace function public.accept_friend_request(p_friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  update public.friendships f
  set status = 'accepted', accepted_at = now(), blocked_by = null
  where f.id = p_friendship_id
    and f.addressee_id = auth.uid()
    and f.status = 'pending';

  if not found then raise exception 'friend request not available'; end if;
  return true;
end;
$$;

create or replace function public.reject_friend_request(p_friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  update public.friendships f
  set status = 'rejected', accepted_at = null, blocked_by = null
  where f.id = p_friendship_id
    and f.addressee_id = auth.uid()
    and f.status = 'pending';

  if not found then raise exception 'friend request not available'; end if;
  return true;
end;
$$;

create or replace function public.remove_friend(p_friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  delete from public.friendships f
  where f.id = p_friendship_id
    and auth.uid() in (f.requester_id, f.addressee_id)
    and f.status <> 'blocked';

  if not found then raise exception 'friendship not removable'; end if;
  return true;
end;
$$;

create or replace function public.block_friend(p_friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  update public.friendships f
  set status = 'blocked', blocked_by = auth.uid(), accepted_at = null
  where f.id = p_friendship_id
    and auth.uid() in (f.requester_id, f.addressee_id);

  if not found then raise exception 'friendship not found'; end if;
  return true;
end;
$$;

create or replace function public.unblock_friend(p_friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  delete from public.friendships f
  where f.id = p_friendship_id
    and f.status = 'blocked'
    and f.blocked_by = auth.uid();

  if not found then raise exception 'blocked friendship not found'; end if;
  return true;
end;
$$;

create or replace function public.get_my_friendships()
returns table (
  friendship_id uuid,
  other_user_id uuid,
  other_public_id text,
  other_display_name text,
  other_avatar_url text,
  status text,
  direction text,
  blocked_by_me boolean,
  created_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select
    f.id,
    case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end,
    p.public_id,
    p.display_name,
    p.avatar_url,
    f.status,
    case when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end,
    coalesce(f.blocked_by = auth.uid(), false),
    f.created_at
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() is not null
    and auth.uid() in (f.requester_id, f.addressee_id)
    and (f.status <> 'blocked' or f.blocked_by = auth.uid())
  order by
    case f.status when 'pending' then 0 when 'accepted' then 1 else 2 end,
    f.updated_at desc;
$$;

revoke execute on function public.lookup_player_by_public_id(text) from public;
revoke execute on function public.send_friend_request(text) from public;
revoke execute on function public.accept_friend_request(uuid) from public;
revoke execute on function public.reject_friend_request(uuid) from public;
revoke execute on function public.remove_friend(uuid) from public;
revoke execute on function public.block_friend(uuid) from public;
revoke execute on function public.unblock_friend(uuid) from public;
revoke execute on function public.get_my_friendships() from public;

grant execute on function public.lookup_player_by_public_id(text) to authenticated;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.reject_friend_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.block_friend(uuid) to authenticated;
grant execute on function public.unblock_friend(uuid) to authenticated;
grant execute on function public.get_my_friendships() to authenticated;

-- Friend requests should appear without a refresh. RLS still controls which
-- authenticated participants receive row changes.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'friendships'
  ) then
    alter publication supabase_realtime add table public.friendships;
  end if;
end $$;
