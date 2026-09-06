-- R22: The Vault on Remote Session V2.
-- Three cooperative locks composed from private code hints, server dice, and both-locked keys.
-- Private answers stay server-only and are discarded after each aggregate resolution.

alter table public.remote_night_game_lobby_v2
  drop constraint if exists remote_night_game_lobby_v2_proposed_game_check,
  drop constraint if exists remote_night_game_lobby_v2_locked_game_check;

alter table public.remote_night_game_lobby_v2
  add constraint remote_night_game_lobby_v2_proposed_game_check check (
    proposed_game is null or proposed_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads','the_vault'
    )
  ),
  add constraint remote_night_game_lobby_v2_locked_game_check check (
    locked_game is null or locked_game in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads','the_vault'
    )
  );

alter table public.remote_night_game_runtime_v2
  drop constraint if exists remote_night_game_runtime_v2_game_id_check;

alter table public.remote_night_game_runtime_v2
  add constraint remote_night_game_runtime_v2_game_id_check check (
    game_id in (
      'board','know_me','truth','dare','positions','commands','mixed',
      'last_card_standing','dice_duel','secret_sequence','midnight_draft',
      'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
      'double_or_nothing','crossroads','the_vault'
    )
  );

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
  sequence_kinds text[] := array[]::text[];
  result text[] := array['board','dice_duel','double_or_nothing','crossroads','the_vault']::text[];
  eligible_command_count integer := 0;
begin
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  if s.id is null then raise exception 'remote night not found'; end if;
  select coalesce(array_agg(value::text),array[]::text[]) into mutual_ids
  from jsonb_array_elements_text(coalesce(s.state #> '{nightPreparation,mutualIds}','[]'::jsonb));

  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids) then result := array_append(result,'know_me'); end if;
  if 'deep_questions'=any(mutual_ids) then result := array_append(result,'truth'); end if;
  if 'light_dares'=any(mutual_ids) or 'bold_dares'=any(mutual_ids) then result := array_append(result,'dare'); end if;
  if 'private_rewards'=any(mutual_ids) then
    result := array_append(result,'positions');
    result := array_append(result,'last_card_standing');
    result := array_append(result,'midnight_memory');
  end if;
  if 'winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids) then result := array_append(result,'commands'); end if;
  if 'private_rewards'=any(mutual_ids) and ('winner_command'=any(mutual_ids) or 'private_deck'=any(mutual_ids)) then result := array_append(result,'mixed'); end if;

  sequence_kinds := public.remote_secret_sequence_allowed_kinds_v2(s.id);
  if cardinality(sequence_kinds) >= 2 then result := array_append(result,'secret_sequence'); end if;
  if cardinality(sequence_kinds) >= 1 then
    result := array_append(result,'midnight_draft');
    result := array_append(result,'intimacy_sync');
    result := array_append(result,'secret_auction');
  end if;
  if 'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds) then
    result := array_append(result,'the_deal');
  elsif 'command'=any(sequence_kinds) then
    select count(*) into eligible_command_count from public.remote_night_command_snapshots c
    where c.session_id=s.id and c.owner_user_id in (s.player1_id,s.player2_id)
      and public.remote_level_allows_intensity_v2(
        coalesce(s.state #>> '{nightPreparation,effectiveLevel}','romantic'),
        public.remote_secret_sequence_command_intensity_v2(c.intensity)
      );
    if eligible_command_count >= 10 then result := array_append(result,'the_deal'); end if;
  end if;
  if 'guess_partner'=any(mutual_ids) or 'deep_questions'=any(mutual_ids)
     or 'position'=any(sequence_kinds) or 'dare'=any(sequence_kinds) or 'command'=any(sequence_kinds)
  then result := array_append(result,'chain_reaction'); end if;
  return result;
end;
$$;

revoke execute on function public.remote_game_lobby_allowed_ids_v2(uuid) from public;

create or replace function public.propose_remote_game_v2(p_session_id uuid,p_game_id text)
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
  if p_game_id not in (
    'board','know_me','truth','dare','positions','commands','mixed',
    'last_card_standing','dice_duel','secret_sequence','midnight_draft',
    'intimacy_sync','secret_auction','the_deal','chain_reaction','midnight_memory',
    'double_or_nothing','crossroads','the_vault'
  ) then raise exception 'invalid game'; end if;
  s := public.assert_remote_game_lobby_ready_v2(p_session_id);
  allowed_ids := public.remote_game_lobby_allowed_ids_v2(s.id);
  if not (p_game_id=any(allowed_ids)) then raise exception 'game not allowed by mutual preferences'; end if;
  my_slot := case when s.player1_id=auth.uid() then 'player1' else 'player2' end;
  insert into public.remote_night_game_lobby_v2 as lobby(
    session_id,proposed_game,proposed_by,proposal_version,player1_confirmed,player2_confirmed,locked_game
  ) values(s.id,p_game_id,auth.uid(),1,my_slot='player1',my_slot='player2',null)
  on conflict(session_id) do update set
    proposed_game=excluded.proposed_game,proposed_by=excluded.proposed_by,
    proposal_version=lobby.proposal_version+1,player1_confirmed=(my_slot='player1'),
    player2_confirmed=(my_slot='player2'),locked_game=null;
  perform public.sync_remote_game_lobby_v2(s.id);
  return public.get_remote_game_lobby_v2(s.id);
end;
$$;

revoke execute on function public.propose_remote_game_v2(uuid,text) from public;
grant execute on function public.propose_remote_game_v2(uuid,text) to authenticated;

-- Specialized games must never bypass their validation through generic choices.
create or replace function public.remote_game_secret_choice_submit_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice_key text,p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2; my_slot text;
begin
  if p_choice_key is null or char_length(p_choice_key) not between 1 and 64
     or p_choice_key !~ '^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$' then raise exception 'invalid secret choice key'; end if;
  if p_payload is null or jsonb_typeof(p_payload)='null' then raise exception 'secret choice payload required'; end if;
  if octet_length(p_payload::text) > 4096 then raise exception 'secret choice payload too large'; end if;
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in (
    'secret_sequence','midnight_draft','intimacy_sync','secret_auction',
    'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads','the_vault'
  ) then raise exception 'use specialized game rpc'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot := public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(s.id,r.game_id,p_choice_key,my_slot,auth.uid(),p_payload,now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'secret choice already locked'; end if;
  update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=s.id;
  return public.remote_game_secret_choice_status_v2(s.id,p_choice_key);
end;
$$;

create or replace function public.remote_game_secret_choice_reveal_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_choice_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.remote_night_game_runtime_v2; p1 jsonb; p2 jsonb; row_count integer;
begin
  r := public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.status <> 'active' then raise exception 'game runtime not active'; end if;
  if r.game_id in (
    'secret_sequence','midnight_draft','intimacy_sync','secret_auction',
    'the_deal','chain_reaction','midnight_memory','double_or_nothing','crossroads','the_vault'
  ) then raise exception 'use specialized game rpc'; end if;
  select count(*) into row_count from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  if row_count <> 2 then raise exception 'both players must lock before reveal'; end if;
  select payload into p1 from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key and owner_slot='player2';
  if p1 is null or p2 is null then raise exception 'both players must lock before reveal'; end if;
  update public.remote_night_game_secret_choices_v2 set revealed_at=coalesce(revealed_at,now())
  where session_id=p_session_id and game_id=r.game_id and choice_key=p_choice_key;
  update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=p_session_id;
  return jsonb_build_object('choiceKey',p_choice_key,'gameId',r.game_id,'player1',p1,'player2',p2,'revealed',true);
end;
$$;

revoke execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) from public;
revoke execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) from public;
grant execute on function public.remote_game_secret_choice_submit_v2(uuid,bigint,text,jsonb) to authenticated;
grant execute on function public.remote_game_secret_choice_reveal_v2(uuid,bigint,text) to authenticated;


create table if not exists public.remote_vault_secrets_v2 (
  session_id uuid primary key references public.remote_night_sessions_v2(id) on delete cascade,
  code jsonb not null check (jsonb_typeof(code)='array' and jsonb_array_length(code)=4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.remote_vault_secrets_v2 enable row level security;
revoke all on table public.remote_vault_secrets_v2 from public;
revoke all on table public.remote_vault_secrets_v2 from anon;
revoke all on table public.remote_vault_secrets_v2 from authenticated;

create or replace function public.start_locked_remote_vault_v2(
  p_session_id uuid,p_expected_session_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  l public.remote_night_game_lobby_v2;
  next_state jsonb;
  next_code jsonb;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and status in ('lobby','active') and auth.uid() in (player1_id,player2_id) for update;
  if s.id is null then raise exception 'remote night not available'; end if;
  if s.revision<>p_expected_session_revision then raise exception 'stale session revision'; end if;
  if s.current_game is not null then raise exception 'game already started'; end if;
  if s.phase<>'game_selected' then raise exception 'game is not jointly confirmed'; end if;
  select * into l from public.remote_night_game_lobby_v2 where session_id=s.id for update;
  if l.session_id is null or l.locked_game<>'the_vault'
     or not l.player1_confirmed or not l.player2_confirmed
  then raise exception 'the vault not jointly confirmed'; end if;

  next_code:=jsonb_build_array(
    public.remote_game_rng_int_v2(1,4),public.remote_game_rng_int_v2(1,4),
    public.remote_game_rng_int_v2(1,4),public.remote_game_rng_int_v2(1,4)
  );
  insert into public.remote_vault_secrets_v2 as saved(session_id,code,created_at,updated_at)
  values(s.id,next_code,now(),now())
  on conflict(session_id) do update set code=excluded.code,updated_at=now();
  delete from public.remote_night_game_secret_choices_v2 where session_id=s.id and game_id='the_vault';

  next_state:=jsonb_build_object(
    'version',1,'game','the_vault','phase','sequence','turn',null,
    'attempt',1,'locksOpened',0,'dice',jsonb_build_object('player1',null,'player2',null),
    'journey','[]'::jsonb,'lastResult',null,'outcome',null,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  );
  insert into public.remote_night_game_runtime_v2 as runtime(
    session_id,game_id,status,current_turn,state,revision,started_at,completed_at
  ) values(s.id,'the_vault','active',null,next_state,0,now(),null)
  on conflict(session_id) do update set
    game_id=excluded.game_id,status='active',current_turn=null,state=excluded.state,
    revision=runtime.revision+1,started_at=now(),completed_at=null;
  update public.remote_night_sessions_v2 set
    status='active',current_game='the_vault',phase='game_selected',revision=revision+1,
    started_at=coalesce(started_at,now()) where id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.get_remote_vault_private_status_v2(p_session_id uuid)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2;
  r public.remote_night_game_runtime_v2;
  saved public.remote_vault_secrets_v2;
  my_slot text; partner_slot text; lock_kind text; v_choice_key text; hint jsonb:='[]'::jsonb;
  my_locked boolean:=false; partner_locked boolean:=false; both_locked boolean:=false;
  attempt_number integer;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into s from public.remote_night_sessions_v2
  where id=p_session_id and auth.uid() in (player1_id,player2_id);
  if s.id is null then raise exception 'remote night not available'; end if;
  select * into r from public.remote_night_game_runtime_v2 where session_id=s.id and game_id='the_vault';
  if r.session_id is null then raise exception 'the vault not active'; end if;
  select * into saved from public.remote_vault_secrets_v2 where session_id=s.id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  partner_slot:=public.remote_v2_other_slot(my_slot);
  lock_kind:=case when r.status='completed' then 'complete' else coalesce(r.state->>'phase','complete') end;
  attempt_number:=coalesce((r.state->>'attempt')::integer,1);
  v_choice_key:=case
    when lock_kind='sequence' then 'vault_code:'||attempt_number::text
    when lock_kind='key' then 'vault_key:'||attempt_number::text
    else 'vault_none'
  end;
  if lock_kind='sequence' and saved.session_id is not null then
    hint:=case when my_slot='player1' then jsonb_build_array(
      jsonb_build_object('index',1,'digit',(saved.code->>0)::integer),
      jsonb_build_object('index',3,'digit',(saved.code->>2)::integer)
    ) else jsonb_build_array(
      jsonb_build_object('index',2,'digit',(saved.code->>1)::integer),
      jsonb_build_object('index',4,'digit',(saved.code->>3)::integer)
    ) end;
  end if;
  select
    coalesce(bool_or(owner_slot=my_slot),false),
    coalesce(bool_or(owner_slot=partner_slot),false),count(*)=2
  into my_locked,partner_locked,both_locked
  from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key;
  return jsonb_build_object(
    'lock',lock_kind,'attempt',attempt_number,'choiceKey',v_choice_key,'hint',hint,
    'myLocked',my_locked,'partnerLocked',partner_locked,'bothLocked',both_locked
  );
end;
$$;

create or replace function public.remote_vault_submit_code_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  saved public.remote_vault_secrets_v2; st jsonb; my_slot text; v_choice_key text;
  p1 jsonb; p2 jsonb; expected_code text; code_p1 text; code_p2 text;
  attempt_number integer; locked_count integer; opened_count integer; journey jsonb;
begin
  if p_code is null or p_code !~ '^[1-4]{4}$' then raise exception 'invalid vault code'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'the_vault' or r.status<>'active' then raise exception 'the vault not active'; end if;
  if r.state->>'phase'<>'sequence' then raise exception 'vault sequence lock is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  select * into saved from public.remote_vault_secrets_v2 where session_id=s.id;
  if saved.session_id is null then raise exception 'vault secret missing'; end if;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  attempt_number:=coalesce((r.state->>'attempt')::integer,1);
  v_choice_key:='vault_code:'||attempt_number::text;
  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(s.id,'the_vault',v_choice_key,my_slot,auth.uid(),jsonb_build_object('code',p_code),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'vault code already locked'; end if;
  select count(*) into locked_count from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key;
  if locked_count<2 then
    update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=s.id;
    return public.get_remote_vault_private_status_v2(s.id);
  end if;
  select payload into p1 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key and owner_slot='player2';
  code_p1:=p1->>'code'; code_p2:=p2->>'code';
  expected_code:=(saved.code->>0)||(saved.code->>1)||(saved.code->>2)||(saved.code->>3);
  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key;
  st:=r.state;
  if code_p1=expected_code and code_p2=expected_code then
    opened_count:=coalesce((st->>'locksOpened')::integer,0)+1;
    journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
      'lock','sequence','result','opened','attempt',attempt_number,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    ));
    st:=jsonb_set(st,'{phase}',to_jsonb('dice'::text),true);
    st:=jsonb_set(st,'{attempt}',to_jsonb(1),true);
    st:=jsonb_set(st,'{locksOpened}',to_jsonb(opened_count),true);
    st:=jsonb_set(st,'{journey}',journey,true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object('lock','sequence','result','opened'),true);
  else
    st:=jsonb_set(st,'{attempt}',to_jsonb(attempt_number+1),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'lock','sequence','result','retry','executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    ),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  return public.get_remote_vault_private_status_v2(s.id);
end;
$$;

create or replace function public.remote_vault_roll_die_v2(
  p_session_id uuid,p_expected_runtime_revision bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; dice_state jsonb; my_slot text; other_slot text;
  my_roll integer; other_roll integer; attempt_number integer; opened_count integer; journey jsonb;
begin
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'the_vault' or r.status<>'active' then raise exception 'the vault not active'; end if;
  if r.state->>'phase'<>'dice' then raise exception 'vault dice lock is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  other_slot:=public.remote_v2_other_slot(my_slot); st:=r.state;
  if st #>> array['dice',my_slot] is not null then raise exception 'vault die already rolled'; end if;
  my_roll:=public.remote_game_rng_int_v2(1,6);
  st:=jsonb_set(st,array['dice',my_slot],to_jsonb(my_roll),true);
  other_roll:=coalesce((st #>> array['dice',other_slot])::integer,0);
  if other_roll=0 then
    update public.remote_night_game_runtime_v2 set state=st,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;
  attempt_number:=coalesce((st->>'attempt')::integer,1);
  dice_state:=st->'dice';
  if my_roll+other_roll>=7 then
    opened_count:=coalesce((st->>'locksOpened')::integer,0)+1;
    journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
      'lock','dice','result','opened','attempt',attempt_number,'total',my_roll+other_roll,
      'executionConsent',false,'passPenalty',0
    ));
    st:=jsonb_set(st,'{phase}',to_jsonb('key'::text),true);
    st:=jsonb_set(st,'{attempt}',to_jsonb(1),true);
    st:=jsonb_set(st,'{locksOpened}',to_jsonb(opened_count),true);
    st:=jsonb_set(st,'{journey}',journey,true);
    st:=jsonb_set(st,'{dice}',jsonb_build_object('player1',null,'player2',null),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object('lock','dice','result','opened','total',my_roll+other_roll),true);
  else
    st:=jsonb_set(st,'{attempt}',to_jsonb(attempt_number+1),true);
    st:=jsonb_set(st,'{dice}',jsonb_build_object('player1',null,'player2',null),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'lock','dice','result','retry','total',my_roll+other_roll,'rolls',dice_state,
      'executionConsent',false,'passPenalty',0
    ),true);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

create or replace function public.remote_vault_choose_key_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; v_choice_key text; p1 jsonb; p2 jsonb;
  key_p1 text; key_p2 text; attempt_number integer; locked_count integer; opened_count integer;
  journey jsonb; outcome jsonb;
begin
  if p_key is null or p_key not in ('bronze','silver','gold') then raise exception 'invalid vault key'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'the_vault' or r.status<>'active' then raise exception 'the vault not active'; end if;
  if r.state->>'phase'<>'key' then raise exception 'vault key lock is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  attempt_number:=coalesce((r.state->>'attempt')::integer,1);
  v_choice_key:='vault_key:'||attempt_number::text;
  insert into public.remote_night_game_secret_choices_v2(
    session_id,game_id,choice_key,owner_slot,owner_user_id,payload,locked_at,revealed_at
  ) values(s.id,'the_vault',v_choice_key,my_slot,auth.uid(),jsonb_build_object('key',p_key),now(),null)
  on conflict(session_id,game_id,choice_key,owner_slot) do nothing;
  if not found then raise exception 'vault key already locked'; end if;
  select count(*) into locked_count from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key;
  if locked_count<2 then
    update public.remote_night_game_runtime_v2 set revision=revision+1 where session_id=s.id;
    return public.get_remote_vault_private_status_v2(s.id);
  end if;
  select payload into p1 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key and owner_slot='player1';
  select payload into p2 from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key and owner_slot='player2';
  key_p1:=p1->>'key'; key_p2:=p2->>'key';
  delete from public.remote_night_game_secret_choices_v2
  where session_id=s.id and game_id='the_vault' and choice_key=v_choice_key;
  st:=r.state;
  if key_p1=key_p2 and key_p1 in ('bronze','silver','gold') then
    opened_count:=coalesce((st->>'locksOpened')::integer,0)+1;
    journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
      'lock','key','result','opened','attempt',attempt_number,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    ));
    outcome:=jsonb_build_object(
      'type','cooperative','reason','vault_open','locksOpened',opened_count,'journey',journey,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    );
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{locksOpened}',to_jsonb(opened_count),true);
    st:=jsonb_set(st,'{journey}',journey,true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object('lock','key','result','opened'),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
    st:=jsonb_set(st,'{turn}','null'::jsonb,true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
    perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
  else
    st:=jsonb_set(st,'{attempt}',to_jsonb(attempt_number+1),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'lock','key','result','retry','executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    ),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  end if;
  return public.get_remote_vault_private_status_v2(s.id);
end;
$$;

create or replace function public.remote_vault_consent_action_v2(
  p_session_id uuid,p_expected_runtime_revision bigint,p_outcome text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.remote_night_sessions_v2; r public.remote_night_game_runtime_v2;
  st jsonb; my_slot text; lock_kind text; attempt_number integer; next_code jsonb;
  journey jsonb; outcome jsonb; opened_count integer;
begin
  if p_outcome is null or p_outcome not in ('change','soft_pass') then raise exception 'invalid consent outcome'; end if;
  r:=public.assert_remote_runtime_v2(p_session_id,p_expected_runtime_revision);
  if r.game_id<>'the_vault' or r.status<>'active' then raise exception 'the vault not active'; end if;
  lock_kind:=r.state->>'phase';
  if lock_kind not in ('sequence','dice','key') then raise exception 'vault lock is closed'; end if;
  select * into s from public.remote_night_sessions_v2 where id=p_session_id;
  my_slot:=public.remote_v2_slot_for_user(s,auth.uid());
  if my_slot is null then raise exception 'not a participant'; end if;
  delete from public.remote_night_game_secret_choices_v2 where session_id=s.id and game_id='the_vault';
  st:=r.state; attempt_number:=coalesce((st->>'attempt')::integer,1);
  if p_outcome='change' then
    if lock_kind='sequence' then
      next_code:=jsonb_build_array(
        public.remote_game_rng_int_v2(1,4),public.remote_game_rng_int_v2(1,4),
        public.remote_game_rng_int_v2(1,4),public.remote_game_rng_int_v2(1,4)
      );
      update public.remote_vault_secrets_v2 set code=next_code,updated_at=now() where session_id=s.id;
    end if;
    st:=jsonb_set(st,'{attempt}',to_jsonb(attempt_number+1),true);
    st:=jsonb_set(st,'{dice}',jsonb_build_object('player1',null,'player2',null),true);
    st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
      'lock',lock_kind,'result','changed','executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    ),true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
    return public.get_remote_game_runtime_v2(s.id);
  end if;

  journey:=coalesce(st->'journey','[]'::jsonb)||jsonb_build_array(jsonb_build_object(
    'lock',lock_kind,'result','soft_pass','attempt',attempt_number,
    'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  ));
  st:=jsonb_set(st,'{journey}',journey,true);
  st:=jsonb_set(st,'{lastResult}',jsonb_build_object(
    'lock',lock_kind,'result','soft_pass','executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
  ),true);
  st:=jsonb_set(st,'{attempt}',to_jsonb(1),true);
  st:=jsonb_set(st,'{dice}',jsonb_build_object('player1',null,'player2',null),true);
  if lock_kind='sequence' then
    st:=jsonb_set(st,'{phase}',to_jsonb('dice'::text),true);
  elsif lock_kind='dice' then
    st:=jsonb_set(st,'{phase}',to_jsonb('key'::text),true);
  else
    opened_count:=coalesce((st->>'locksOpened')::integer,0);
    outcome:=jsonb_build_object(
      'type','cooperative','reason','vault_complete','locksOpened',opened_count,'journey',journey,
      'executionConsent',false,'passPenalty',0,'individualChoicesExposed',false
    );
    st:=jsonb_set(st,'{phase}',to_jsonb('complete'::text),true);
    st:=jsonb_set(st,'{outcome}',outcome,true);
    st:=jsonb_set(st,'{turn}','null'::jsonb,true);
    update public.remote_night_game_runtime_v2 set state=st,current_turn=null where session_id=s.id;
    perform public.remote_game_complete_with_outcome_v2(s.id,p_expected_runtime_revision,outcome);
    return public.get_remote_game_runtime_v2(s.id);
  end if;
  update public.remote_night_game_runtime_v2 set state=st,current_turn=null,revision=revision+1 where session_id=s.id;
  return public.get_remote_game_runtime_v2(s.id);
end;
$$;

revoke execute on function public.start_locked_remote_vault_v2(uuid,bigint) from public;
revoke execute on function public.get_remote_vault_private_status_v2(uuid) from public;
revoke execute on function public.remote_vault_submit_code_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_vault_roll_die_v2(uuid,bigint) from public;
revoke execute on function public.remote_vault_choose_key_v2(uuid,bigint,text) from public;
revoke execute on function public.remote_vault_consent_action_v2(uuid,bigint,text) from public;

grant execute on function public.start_locked_remote_vault_v2(uuid,bigint) to authenticated;
grant execute on function public.get_remote_vault_private_status_v2(uuid) to authenticated;
grant execute on function public.remote_vault_submit_code_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_vault_roll_die_v2(uuid,bigint) to authenticated;
grant execute on function public.remote_vault_choose_key_v2(uuid,bigint,text) to authenticated;
grant execute on function public.remote_vault_consent_action_v2(uuid,bigint,text) to authenticated;
