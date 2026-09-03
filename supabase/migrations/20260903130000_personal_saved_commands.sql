-- R5: account-owned saved commands + private per-night snapshots.
-- This is Remote Session V2 only. Legacy couple-based remote_partner_cards stay
-- intact until R8 migrates the game engines.

create table if not exists public.user_command_cards (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 240),
  intensity text not null check (intensity in ('romantic','bold','very_bold')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_command_cards enable row level security;

drop trigger if exists user_command_cards_set_updated_at on public.user_command_cards;
create trigger user_command_cards_set_updated_at
  before update on public.user_command_cards
  for each row execute function public.set_updated_at();

create index if not exists user_command_cards_owner_active_idx
  on public.user_command_cards(owner_user_id, active, created_at desc);

drop policy if exists "user_command_cards_select_owner" on public.user_command_cards;
create policy "user_command_cards_select_owner"
  on public.user_command_cards for select to authenticated
  using (owner_user_id = auth.uid());

revoke all on table public.user_command_cards from anon;
revoke insert, update, delete on table public.user_command_cards from authenticated;
grant select on table public.user_command_cards to authenticated;

-- A snapshot deliberately duplicates card text. Editing or deleting a saved
-- command later must never mutate an in-progress or completed night.
create table if not exists public.remote_night_command_snapshots (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.remote_night_sessions_v2(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  owner_slot text not null check (owner_slot in ('player1','player2')),
  source_card_id uuid references public.user_command_cards(id) on delete set null,
  text_snapshot text not null check (char_length(btrim(text_snapshot)) between 1 and 240),
  intensity text not null check (intensity in ('romantic','bold','very_bold')),
  selection_order integer not null check (selection_order >= 0),
  created_at timestamptz not null default now(),
  unique(session_id, owner_user_id, selection_order)
);

alter table public.remote_night_command_snapshots enable row level security;
revoke all on table public.remote_night_command_snapshots from anon;
revoke all on table public.remote_night_command_snapshots from authenticated;

create unique index if not exists remote_night_command_snapshot_saved_once
  on public.remote_night_command_snapshots(session_id, owner_user_id, source_card_id)
  where source_card_id is not null;

create index if not exists remote_night_command_snapshots_session_owner_idx
  on public.remote_night_command_snapshots(session_id, owner_user_id, selection_order);

create table if not exists public.remote_night_command_prep (
  session_id uuid not null references public.remote_night_sessions_v2(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_slot text not null check (player_slot in ('player1','player2')),
  ready boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key(session_id, user_id)
);

alter table public.remote_night_command_prep enable row level security;
revoke all on table public.remote_night_command_prep from anon;
revoke all on table public.remote_night_command_prep from authenticated;

drop trigger if exists remote_night_command_prep_set_updated_at on public.remote_night_command_prep;
create trigger remote_night_command_prep_set_updated_at
  before update on public.remote_night_command_prep
  for each row execute function public.set_updated_at();

-- Internal helper. It publishes counts/readiness only into the shared session
-- row; partner command text remains private during preparation.
create or replace function public.sync_remote_night_command_prep_state(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  p1_count integer;
  p2_count integer;
  p1_ready boolean;
  p2_ready boolean;
  both_ready boolean;
begin
  select * into s
  from public.remote_night_sessions_v2
  where id = p_session_id
  for update;

  if s.id is null then raise exception 'remote night not found'; end if;

  insert into public.remote_night_command_prep(session_id,user_id,player_slot)
  values (s.id,s.player1_id,'player1'),(s.id,s.player2_id,'player2')
  on conflict(session_id,user_id) do nothing;

  select count(*) into p1_count
  from public.remote_night_command_snapshots
  where session_id=s.id and owner_user_id=s.player1_id;

  select count(*) into p2_count
  from public.remote_night_command_snapshots
  where session_id=s.id and owner_user_id=s.player2_id;

  select ready into p1_ready
  from public.remote_night_command_prep
  where session_id=s.id and user_id=s.player1_id;

  select ready into p2_ready
  from public.remote_night_command_prep
  where session_id=s.id and user_id=s.player2_id;

  both_ready := coalesce(p1_ready,false) and coalesce(p2_ready,false)
                and p1_count > 0 and p2_count > 0;

  update public.remote_night_sessions_v2
  set phase = case when both_ready then 'commands_ready' else 'command_preparation' end,
      state = jsonb_set(
        coalesce(state,'{}'::jsonb),
        '{commandPrep}',
        jsonb_build_object(
          'player1Count',p1_count,
          'player2Count',p2_count,
          'player1Ready',coalesce(p1_ready,false),
          'player2Ready',coalesce(p2_ready,false),
          'bothReady',both_ready
        ),
        true
      ),
      revision = revision + 1
  where id=s.id;
end;
$$;

revoke execute on function public.sync_remote_night_command_prep_state(uuid) from public;

create or replace function public.save_user_command_card(
  p_id uuid,
  p_text text,
  p_intensity text,
  p_active boolean default true
)
returns public.user_command_cards
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.user_command_cards;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_intensity not in ('romantic','bold','very_bold') then raise exception 'invalid intensity'; end if;
  if char_length(btrim(coalesce(p_text,''))) not between 1 and 240 then
    raise exception 'invalid command text';
  end if;

  if p_id is null then
    insert into public.user_command_cards(owner_user_id,text,intensity,active)
    values(auth.uid(),btrim(p_text),p_intensity,coalesce(p_active,true))
    returning * into result;
  else
    update public.user_command_cards c
    set text=btrim(p_text), intensity=p_intensity, active=coalesce(p_active,true)
    where c.id=p_id and c.owner_user_id=auth.uid()
    returning * into result;
    if result.id is null then raise exception 'command not found or not owned'; end if;
  end if;

  return result;
end;
$$;

create or replace function public.delete_user_command_card(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  delete from public.user_command_cards c
  where c.id=p_id and c.owner_user_id=auth.uid();
  get diagnostics deleted_count = row_count;
  return deleted_count > 0;
end;
$$;

create or replace function public.get_my_user_command_cards()
returns table(
  id uuid,
  text text,
  intensity text,
  active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
stable
set search_path = public
as $$
  select c.id,c.text,c.intensity,c.active,c.created_at,c.updated_at
  from public.user_command_cards c
  where c.owner_user_id=auth.uid()
  order by c.active desc,c.updated_at desc;
$$;

create or replace function public.get_remote_night_command_prep(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  my_slot text;
  partner_id uuid;
  my_ready boolean;
  partner_ready boolean;
  my_count integer;
  partner_count integer;
  commands jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id);

  if s.id is null then raise exception 'remote night not available'; end if;

  if s.phase not in ('night_preparation','command_preparation','commands_ready') then
    raise exception 'command preparation is closed';
  end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  partner_id := case when s.player1_id=auth.uid() then s.player2_id else s.player1_id end;

  insert into public.remote_night_command_prep(session_id,user_id,player_slot)
  values(s.id,s.player1_id,'player1'),(s.id,s.player2_id,'player2')
  on conflict(session_id,user_id) do nothing;

  select ready into my_ready
  from public.remote_night_command_prep
  where session_id=s.id and user_id=auth.uid();

  select ready into partner_ready
  from public.remote_night_command_prep
  where session_id=s.id and user_id=partner_id;

  select count(*) into my_count
  from public.remote_night_command_snapshots
  where session_id=s.id and owner_user_id=auth.uid();

  select count(*) into partner_count
  from public.remote_night_command_snapshots
  where session_id=s.id and owner_user_id=partner_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id',x.id,
    'sourceCardId',x.source_card_id,
    'text',x.text_snapshot,
    'intensity',x.intensity,
    'selectionOrder',x.selection_order
  ) order by x.selection_order),'[]'::jsonb)
  into commands
  from public.remote_night_command_snapshots x
  where x.session_id=s.id and x.owner_user_id=auth.uid();

  return jsonb_build_object(
    'sessionId',s.id,
    'phase',s.phase,
    'mySlot',my_slot,
    'myReady',coalesce(my_ready,false),
    'partnerReady',coalesce(partner_ready,false),
    'myCount',my_count,
    'partnerCount',partner_count,
    'bothReady',coalesce(my_ready,false) and coalesce(partner_ready,false)
                and my_count>0 and partner_count>0,
    'myCommands',commands
  );
end;
$$;

create or replace function public.set_remote_night_command_selection(
  p_session_id uuid,
  p_saved_card_ids uuid[] default '{}'::uuid[],
  p_custom_cards jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  my_slot text;
  card_count integer;
  distinct_count integer;
  custom_count integer;
  valid_saved_count integer;
  next_order integer := 0;
  item jsonb;
  item_text text;
  item_intensity text;
  item_save boolean;
  new_card_id uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if jsonb_typeof(coalesce(p_custom_cards,'[]'::jsonb)) <> 'array' then raise exception 'invalid custom commands'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id
    and status in ('lobby','active')
    and auth.uid() in (player1_id,player2_id)
  for update;

  if s.id is null then raise exception 'remote night not available'; end if;
  if s.phase not in ('night_preparation','command_preparation','commands_ready') then
    raise exception 'command preparation is closed';
  end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  card_count := cardinality(coalesce(p_saved_card_ids,'{}'::uuid[]));
  custom_count := jsonb_array_length(coalesce(p_custom_cards,'[]'::jsonb));

  if card_count + custom_count > 20 then raise exception 'too many commands'; end if;

  select count(distinct v) into distinct_count
  from unnest(coalesce(p_saved_card_ids,'{}'::uuid[])) v;
  if distinct_count <> card_count then raise exception 'duplicate saved command'; end if;

  select count(*) into valid_saved_count
  from public.user_command_cards c
  where c.owner_user_id=auth.uid() and c.active
    and c.id=any(coalesce(p_saved_card_ids,'{}'::uuid[]));
  if valid_saved_count <> card_count then raise exception 'saved command not available'; end if;

  delete from public.remote_night_command_snapshots
  where session_id=s.id and owner_user_id=auth.uid();

  insert into public.remote_night_command_snapshots(
    session_id,owner_user_id,owner_slot,source_card_id,text_snapshot,intensity,selection_order
  )
  select s.id,auth.uid(),my_slot,c.id,c.text,c.intensity,(u.ord-1)::integer
  from unnest(coalesce(p_saved_card_ids,'{}'::uuid[])) with ordinality u(card_id,ord)
  join public.user_command_cards c on c.id=u.card_id
  where c.owner_user_id=auth.uid() and c.active
  order by u.ord;

  next_order := card_count;

  for item in select value from jsonb_array_elements(coalesce(p_custom_cards,'[]'::jsonb))
  loop
    item_text := btrim(coalesce(item->>'text',''));
    item_intensity := coalesce(item->>'intensity','');
    item_save := coalesce((item->>'save')::boolean,false);

    if char_length(item_text) not between 1 and 240 then raise exception 'invalid command text'; end if;
    if item_intensity not in ('romantic','bold','very_bold') then raise exception 'invalid intensity'; end if;

    new_card_id := null;
    if item_save then
      insert into public.user_command_cards(owner_user_id,text,intensity,active)
      values(auth.uid(),item_text,item_intensity,true)
      returning id into new_card_id;
    end if;

    insert into public.remote_night_command_snapshots(
      session_id,owner_user_id,owner_slot,source_card_id,text_snapshot,intensity,selection_order
    ) values(
      s.id,auth.uid(),my_slot,new_card_id,item_text,item_intensity,next_order
    );
    next_order := next_order + 1;
  end loop;

  insert into public.remote_night_command_prep(session_id,user_id,player_slot,ready)
  values(s.id,auth.uid(),my_slot,false)
  on conflict(session_id,user_id) do update set ready=false;

  perform public.sync_remote_night_command_prep_state(s.id);
  return public.get_remote_night_command_prep(s.id);
end;
$$;

create or replace function public.set_remote_night_commands_ready(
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
  if s.phase not in ('night_preparation','command_preparation','commands_ready') then
    raise exception 'command preparation is closed';
  end if;

  select count(*) into command_count
  from public.remote_night_command_snapshots
  where session_id=s.id and owner_user_id=auth.uid();

  if coalesce(p_ready,false) and command_count < 1 then
    raise exception 'add at least one command';
  end if;

  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;

  insert into public.remote_night_command_prep(session_id,user_id,player_slot,ready)
  values(s.id,auth.uid(),my_slot,coalesce(p_ready,false))
  on conflict(session_id,user_id) do update set ready=excluded.ready;

  perform public.sync_remote_night_command_prep_state(s.id);
  return public.get_remote_night_command_prep(s.id);
end;
$$;

revoke execute on function public.save_user_command_card(uuid,text,text,boolean) from public;
revoke execute on function public.delete_user_command_card(uuid) from public;
revoke execute on function public.get_my_user_command_cards() from public;
revoke execute on function public.get_remote_night_command_prep(uuid) from public;
revoke execute on function public.set_remote_night_command_selection(uuid,uuid[],jsonb) from public;
revoke execute on function public.set_remote_night_commands_ready(uuid,boolean) from public;

grant execute on function public.save_user_command_card(uuid,text,text,boolean) to authenticated;
grant execute on function public.delete_user_command_card(uuid) to authenticated;
grant execute on function public.get_my_user_command_cards() to authenticated;
grant execute on function public.get_remote_night_command_prep(uuid) to authenticated;
grant execute on function public.set_remote_night_command_selection(uuid,uuid[],jsonb) to authenticated;
grant execute on function public.set_remote_night_commands_ready(uuid,boolean) to authenticated;
