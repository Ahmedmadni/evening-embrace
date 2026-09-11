-- Central content management for questions, rules/rewards and game imagery.
-- Authorization is deliberately resolved from auth.users rather than mutable
-- client metadata.

create or replace function public.is_content_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users as users
    where users.id = auth.uid()
      and lower(coalesce(users.email, '')) = 'elmadnim@gmail.com'
  );
$$;

revoke all on function public.is_content_admin() from public;
grant execute on function public.is_content_admin() to authenticated;

create table if not exists public.app_content (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('question', 'rule', 'reward', 'image')),
  game_id text not null default 'global',
  title_ar text,
  title_en text,
  body_ar text,
  body_en text,
  image_url text,
  storage_path text,
  intensity smallint not null default 1 check (intensity between 1 and 3),
  enabled boolean not null default true,
  sort_order integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_content_has_payload check (
    nullif(btrim(coalesce(title_ar, '')), '') is not null
    or nullif(btrim(coalesce(title_en, '')), '') is not null
    or nullif(btrim(coalesce(body_ar, '')), '') is not null
    or nullif(btrim(coalesce(body_en, '')), '') is not null
    or nullif(btrim(coalesce(image_url, '')), '') is not null
  )
);

create index if not exists app_content_runtime_idx
  on public.app_content (kind, game_id, enabled, sort_order, created_at);

create or replace function public.touch_app_content_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_app_content_updated_at on public.app_content;
create trigger touch_app_content_updated_at
before update on public.app_content
for each row execute function public.touch_app_content_updated_at();

create table if not exists public.app_content_audit (
  id bigint generated always as identity primary key,
  content_id uuid,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  changed_by uuid references auth.users(id) on delete set null,
  previous_row jsonb,
  current_row jsonb,
  changed_at timestamptz not null default now()
);

create index if not exists app_content_audit_content_idx
  on public.app_content_audit (content_id, changed_at desc);

create or replace function public.audit_app_content_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.app_content_audit (
    content_id,
    action,
    changed_by,
    previous_row,
    current_row
  ) values (
    coalesce(new.id, old.id),
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists audit_app_content_change on public.app_content;
create trigger audit_app_content_change
after insert or update or delete on public.app_content
for each row execute function public.audit_app_content_change();

alter table public.app_content enable row level security;
alter table public.app_content_audit enable row level security;

drop policy if exists "Published content is readable" on public.app_content;
create policy "Published content is readable"
on public.app_content for select
using (enabled);

drop policy if exists "Content admin can read all" on public.app_content;
create policy "Content admin can read all"
on public.app_content for select
to authenticated
using (public.is_content_admin());

drop policy if exists "Only content admin can insert" on public.app_content;
create policy "Only content admin can insert"
on public.app_content for insert
to authenticated
with check (public.is_content_admin());

drop policy if exists "Only content admin can update" on public.app_content;
create policy "Only content admin can update"
on public.app_content for update
to authenticated
using (public.is_content_admin())
with check (public.is_content_admin());

drop policy if exists "Only content admin can delete" on public.app_content;
create policy "Only content admin can delete"
on public.app_content for delete
to authenticated
using (public.is_content_admin());

drop policy if exists "Only content admin can read audit log" on public.app_content_audit;
create policy "Only content admin can read audit log"
on public.app_content_audit for select
to authenticated
using (public.is_content_admin());

grant select on public.app_content to anon, authenticated;
grant insert, update, delete on public.app_content to authenticated;
grant select on public.app_content_audit to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'admin-content',
  'admin-content',
  true,
  6291456,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view managed content images" on storage.objects;
create policy "Public can view managed content images"
on storage.objects for select
using (bucket_id = 'admin-content');

drop policy if exists "Content admin can upload images" on storage.objects;
create policy "Content admin can upload images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'admin-content' and public.is_content_admin());

drop policy if exists "Content admin can update images" on storage.objects;
create policy "Content admin can update images"
on storage.objects for update
to authenticated
using (bucket_id = 'admin-content' and public.is_content_admin())
with check (bucket_id = 'admin-content' and public.is_content_admin());

drop policy if exists "Content admin can delete images" on storage.objects;
create policy "Content admin can delete images"
on storage.objects for delete
to authenticated
using (bucket_id = 'admin-content' and public.is_content_admin());
