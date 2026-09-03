-- Prevent one remote game from silently overwriting another unfinished game.
-- Same-game state transitions are unaffected.

create or replace function public.guard_remote_game_switch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'active'
     and old.current_game is not null
     and new.current_game is distinct from old.current_game
     and coalesce(old.phase, '') not in ('completed', 'passed', 'cancelled') then
    raise exception 'another remote game is active';
  end if;

  return new;
end;
$$;

drop trigger if exists remote_game_sessions_guard_game_switch
  on public.remote_game_sessions;

create trigger remote_game_sessions_guard_game_switch
  before update on public.remote_game_sessions
  for each row execute function public.guard_remote_game_switch();
