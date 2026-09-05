-- R10 hardening: once a secret choice is locked it is immutable until an internal
-- game transition resets that choice key. Reveal reads each JSON payload directly
-- instead of relying on an aggregate over jsonb.

create or replace function public.remote_game_secret_choice_submit_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice_key text,
  p_payload jsonb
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
begin
  if p_choice_key is null
     or char_length(p_choice_key) not between 1 and 64
     or p_choice_key !~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$'
  then
    raise exception 'invalid secret choice key';
  end if;

  if p_payload is null or jsonb_typeof(p_payload)='null' then
    raise exception 'secret choice payload required';
  end if;

  if octet_length(p_payload::text) > 4096 then
    raise exception 'secret choice payload too large';
  end if;

  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;

  select * into s
  from public.remote_night_sessions_v2
  where id=p_session_id;

  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;

  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(
    s.id,r.game_id,p_choice_key,my_slot,auth.uid(),p_payload,now(),null
  )
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;

  if not found then
    raise exception 'secret choice already locked';
  end if;

  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=s.id;

  return public.remote_game_secret_choice_status_v2(s.id,p_choice_key);
end;
$$;


create or replace function public.remote_game_secret_choice_reveal_v2(
  p_session_id uuid,
  p_expected_runtime_revision bigint,
  p_choice_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2;
  p1 jsonb;
  p2 jsonb;
  row_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;

  select count(*)
  into row_count
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key;

  if row_count <> 2 then
    raise exception 'both players must lock before reveal';
  end if;

  select payload into p1
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key
    and owner_slot='player1';

  select payload into p2
  from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key
    and owner_slot='player2';

  if p1 is null or p2 is null then
    raise exception 'both players must lock before reveal';
  end if;

  update public.remote_night_game_secret_choices_v2
  set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id
    and game_id=r.game_id
    and choice_key=p_choice_key;

  update public.remote_night_game_runtime_v2
  set revision=revision+1
  where session_id=p_session_id;

  return jsonb_build_object(
    'choiceKey',p_choice_key,
    'gameId',r.game_id,
    'player1',p1,
    'player2',p2,
    'revealed',true
  );
end;
$$;

revoke execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) from public;
revoke execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) from public;
grant execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) to authenticated;
grant execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) to authenticated;
