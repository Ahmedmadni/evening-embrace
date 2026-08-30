-- ============================================================================
-- AFTER HOURS — Phase 1 target schema (documentation only)
-- ----------------------------------------------------------------------------
-- Phase 1 ships with a typed localStorage store (src/lib/game/store.tsx).
-- This file documents the database schema that Phase 2+ will migrate to when
-- Lovable Cloud is enabled. Nothing here is executed yet.
-- ============================================================================

create type public.game_level as enum ('romantic', 'hot', 'after_hours');
create type public.duration_mode as enum ('quick', 'classic', 'long_night', 'unlimited');
create type public.session_status as enum ('setup', 'preferences', 'active', 'paused', 'completed', 'cancelled');
create type public.preference_choice as enum ('want', 'maybe', 'not_tonight');
create type public.approval_status as enum ('pending', 'approved', 'rejected');
create type public.card_category as enum (
  'romance', 'questions', 'challenges', 'surprise',
  'private_rewards', 'winners_choice', 'partners_choice', 'mystery'
);

-- A couple is the top-level private space (1 device pair in phase 1,
-- synced accounts later).
create table public.couples (
  id uuid primary key default gen_random_uuid(),
  name text,
  couple_level int not null default 1,
  current_streak int not null default 0,
  total_sessions int not null default 0,
  created_at timestamptz not null default now()
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  slot smallint not null check (slot in (1, 2)),
  name text not null,
  avatar_emoji text not null,
  color text not null,
  unique (couple_id, slot)
);

create table public.wallets (
  player_id uuid primary key references public.players(id) on delete cascade,
  love_points int not null default 0,
  scratch_tokens int not null default 0,
  command_tokens int not null default 0,
  fire_tokens int not null default 0
);

create table public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  status public.session_status not null default 'setup',
  duration_mode public.duration_mode,
  rounds_planned int,
  rounds_played int not null default 0,
  level public.game_level,
  after_hours_ack boolean not null default false,
  mutuals text[] not null default '{}',
  player1_points int not null default 0,
  player2_points int not null default 0,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

-- Per-player, per-session answers. Partner answers are never exposed
-- to the other player; only the computed mutual list is shared.
create table public.session_preferences (
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  pref_key text not null,
  choice public.preference_choice not null,
  primary key (session_id, player_id, pref_key)
);

create table public.private_deck_cards (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  title text not null,
  short_description text not null default '',
  category public.card_category not null,
  intensity public.game_level not null default 'romantic',
  created_by smallint not null check (created_by in (1, 2)),
  player1_status public.approval_status not null default 'pending',
  player2_status public.approval_status not null default 'pending',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- A card enters play only when: active AND both statuses = 'approved'.

create table public.achievements (
  id text primary key,
  title_ar text not null,
  title_en text not null,
  emoji text not null
);

create table public.couple_achievements (
  couple_id uuid not null references public.couples(id) on delete cascade,
  achievement_id text not null references public.achievements(id),
  unlocked_at timestamptz not null default now(),
  primary key (couple_id, achievement_id)
);

create table public.couple_settings (
  couple_id uuid primary key references public.couples(id) on delete cascade,
  language text not null default 'ar' check (language in ('ar', 'en')),
  sound boolean not null default true,
  haptics boolean not null default true,
  animations boolean not null default true,
  hide_previews boolean not null default false,
  age_confirmed boolean not null default false,
  after_hours_ack boolean not null default false
);
