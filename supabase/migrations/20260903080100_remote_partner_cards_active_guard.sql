-- A card already offered in an unfinished remote card night is immutable until
-- that night completes. This keeps both devices on the same durable card set.

create or replace function public.remote_partner_card_is_locked(
  p_couple_id uuid,
  p_card_id uuid
)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.remote_game_sessions s
    where s.couple_id = p_couple_id
      and s.status = 'active'
      and s.current_game = 'partner_cards'
      and s.phase in ('choosing','ready','executing')
      and exists (
        select 1
        from jsonb_array_elements_text(coalesce(s.state -> 'offeredIds','[]'::jsonb)) value
        where value::uuid = p_card_id
      )
  );
$$;

revoke execute on function public.remote_partner_card_is_locked(uuid,uuid) from public;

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
    if public.remote_partner_card_is_locked(my_couple_id,p_id) then
      raise exception 'card locked by active night';
    end if;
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
  if public.remote_partner_card_is_locked(my_couple_id,p_id) then
    raise exception 'card locked by active night';
  end if;
  delete from public.remote_partner_cards c
  where c.id = p_id and c.couple_id = my_couple_id and c.owner_user_id = auth.uid();
  get diagnostics deleted_count = row_count;
  return deleted_count > 0;
end;
$$;

revoke execute on function public.save_remote_partner_card(uuid,text,text,boolean,boolean) from public;
revoke execute on function public.delete_remote_partner_card(uuid) from public;
grant execute on function public.save_remote_partner_card(uuid,text,text,boolean,boolean) to authenticated;
grant execute on function public.delete_remote_partner_card(uuid) to authenticated;
