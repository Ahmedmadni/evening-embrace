-- R4 hardening: removing a friendship/account must not be blocked by old night rows.
-- Remote V2 relationship history is private relationship-scoped data, so it is
-- intentionally cleaned up when the underlying friendship or user is deleted.

alter table public.remote_night_sessions_v2
  drop constraint if exists remote_night_sessions_v2_friendship_id_fkey,
  drop constraint if exists remote_night_sessions_v2_invitation_id_fkey,
  drop constraint if exists remote_night_sessions_v2_created_by_fkey,
  drop constraint if exists remote_night_sessions_v2_player1_id_fkey,
  drop constraint if exists remote_night_sessions_v2_player2_id_fkey;

alter table public.remote_night_sessions_v2
  add constraint remote_night_sessions_v2_friendship_id_fkey
    foreign key (friendship_id) references public.friendships (id) on delete cascade,
  add constraint remote_night_sessions_v2_invitation_id_fkey
    foreign key (invitation_id) references public.remote_night_invitations (id) on delete cascade,
  add constraint remote_night_sessions_v2_created_by_fkey
    foreign key (created_by) references auth.users (id) on delete cascade,
  add constraint remote_night_sessions_v2_player1_id_fkey
    foreign key (player1_id) references auth.users (id) on delete cascade,
  add constraint remote_night_sessions_v2_player2_id_fkey
    foreign key (player2_id) references auth.users (id) on delete cascade;
