/**
 * AFTER HOURS — core domain types.
 * These mirror the future Supabase schema (see docs/schema.sql) so the
 * local-first store can be swapped for a database without UI changes.
 */

export type PlayerSlot = "player1" | "player2";

export type GameLevel = "romantic" | "hot" | "after_hours";

export type DurationMode = "quick" | "classic" | "long_night" | "unlimited";

export type SessionStatus = "setup" | "active" | "paused" | "completed" | "cancelled";

export type PreferenceChoice = "want" | "maybe" | "not_tonight";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type PreferenceCategory =
  | "romance"
  | "questions"
  | "challenges"
  | "surprise"
  | "private_rewards"
  | "winners_choice"
  | "partners_choice"
  | "mystery";

export type CurrencyKey = "love_points" | "scratch_tokens" | "command_tokens" | "fire_tokens";

export interface Player {
  id: string;
  slot: PlayerSlot;
  name: string;
  emoji: string;
  /** Semantic token name used for the player's identity color. */
  color: PlayerColor;
}

export type PlayerColor = "rose" | "wine" | "champagne" | "plum" | "ember";

export interface Couple {
  id: string;
  created_at: string;
  streak_nights: number;
  couple_level: number;
  total_games: number;
  last_game_label: string | null;
}

export interface Wallet {
  player_id: string;
  love_points: number;
  scratch_tokens: number;
  command_tokens: number;
  fire_tokens: number;
}

export interface GameSession {
  id: string;
  couple_id: string;
  status: SessionStatus;
  game_level: GameLevel | null;
  duration_mode: DurationMode | null;
  started_at: string | null;
  completed_at: string | null;
  current_round: number;
  total_rounds: number;
  winner_player_id: string | null;
  created_at: string;
  scores: Record<PlayerSlot, number>;
  /** Per-player private preference answers for this session. */
  preferences: Partial<Record<PlayerSlot, Record<string, PreferenceChoice>>>;
  /** Preference ids agreed by both players (computed on completion). */
  mutual_preference_ids: string[];
}

export interface PrivateDeckCard {
  id: string;
  couple_id: string;
  title: string;
  short_description: string;
  category: PreferenceCategory;
  intensity: GameLevel;
  created_by: PlayerSlot;
  player1_status: ApprovalStatus;
  player2_status: ApprovalStatus;
  active: boolean;
  created_at: string;
}

export interface Achievement {
  id: string;
  title_ar: string;
  title_en: string;
  emoji: string;
  unlocked: boolean;
}

export interface AppSettings {
  language: "ar" | "en";
  theme: "light" | "dark";
  sound: boolean;
  haptics: boolean;
  animations: boolean;
  hide_previews: boolean;
  age_confirmed: boolean;
  after_hours_ack: boolean;
}

export interface AppState {
  couple: Couple | null;
  players: Record<PlayerSlot, Player> | null;
  wallets: Record<PlayerSlot, Wallet>;
  session: GameSession | null;
  deck: PrivateDeckCard[];
  achievements: Achievement[];
  settings: AppSettings;
}
