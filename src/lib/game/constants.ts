import type {
  CurrencyKey,
  DurationMode,
  GameLevel,
  PlayerColor,
  PreferenceCategory,
} from "./types";

/** Curated, brand-compatible player colors (solid tokens, no gradients). */
export const PLAYER_COLORS: { key: PlayerColor; className: string }[] = [
  { key: "rose", className: "bg-coral" },
  { key: "wine", className: "bg-berry" },
  { key: "champagne", className: "bg-primary" },
  { key: "plum", className: "bg-level-after" },
  { key: "ember", className: "bg-level-hot" },
];

export const PLAYER_COLOR_CLASS: Record<PlayerColor, string> = {
  rose: "bg-coral",
  wine: "bg-berry",
  champagne: "bg-primary",
  plum: "bg-level-after",
  ember: "bg-level-hot",
};

/** Decorative accents only — the primary icon language is Lucide, not emoji. */
export const AVATAR_EMOJIS = ["Moon", "GlassWater", "Heart", "Flower2", "Flame", "Sparkles", "Layers3", "Crown", "Orbit", "Wine"];

/** Full illustrated avatar choices used by the two local players. */
export const HUSBAND_AVATARS = Array.from(
  { length: 6 },
  (_, index) => `/assets/avatars/husband-${index + 1}.webp`,
);

export const WIFE_AVATARS = Array.from(
  { length: 6 },
  (_, index) => `/assets/avatars/wife-${index + 1}.webp`,
);

export const DURATIONS: { key: DurationMode; minutes: number | null; rounds: number }[] = [
  { key: "quick", minutes: 15, rounds: 3 },
  { key: "classic", minutes: 30, rounds: 5 },
  { key: "long_night", minutes: 60, rounds: 8 },
  { key: "unlimited", minutes: null, rounds: 12 },
];

export const LEVELS: { key: GameLevel; emoji: string; icon: string; colorVar: string }[] = [
  { key: "romantic", emoji: "Heart", icon: "Heart", colorVar: "var(--level-romantic)" },
  { key: "hot", emoji: "Flame", icon: "Flame", colorVar: "var(--level-hot)" },
  { key: "after_hours", emoji: "Moon", icon: "Moon", colorVar: "var(--level-after)" },
];

export const PREFERENCE_CATEGORIES: PreferenceCategory[] = [
  "romance",
  "questions",
  "challenges",
  "surprise",
  "private_rewards",
  "winners_choice",
  "partners_choice",
  "mystery",
];

export const CATEGORY_EMOJI: Record<PreferenceCategory, string> = {
  romance: "Heart",
  questions: "Brain",
  challenges: "Target",
  surprise: "Sparkles",
  private_rewards: "Layers3",
  winners_choice: "Crown",
  partners_choice: "HeartHandshake",
  mystery: "Moon",
};

/** Preference items offered during Mutual Preferences (Phase 1 = generic, non explicit). */
export interface PreferenceItem {
  id: string;
  category: PreferenceCategory;
  minLevel: GameLevel;
}

export const PREFERENCE_ITEMS: PreferenceItem[] = [
  { id: "memories", category: "romance", minLevel: "romantic" },
  { id: "compliments", category: "romance", minLevel: "romantic" },
  { id: "deep_questions", category: "questions", minLevel: "romantic" },
  { id: "guess_partner", category: "questions", minLevel: "romantic" },
  { id: "light_dares", category: "challenges", minLevel: "romantic" },
  { id: "bold_dares", category: "challenges", minLevel: "hot" },
  { id: "surprise_round", category: "surprise", minLevel: "romantic" },
  { id: "private_rewards", category: "private_rewards", minLevel: "hot" },
  { id: "winner_command", category: "winners_choice", minLevel: "hot" },
  { id: "partner_pick", category: "partners_choice", minLevel: "romantic" },
  { id: "mystery_card", category: "mystery", minLevel: "hot" },
  { id: "private_deck", category: "private_rewards", minLevel: "after_hours" },
];

export const LEVEL_ORDER: Record<GameLevel, number> = {
  romantic: 0,
  hot: 1,
  after_hours: 2,
};

/**
 * Active economy. `command_tokens` remains in the persisted Wallet type only
 * as a legacy compatibility field; new UI and reward engines no longer earn
 * or spend it. Partner-authored Command Cards replaced that currency.
 */
export const CURRENCIES: { key: CurrencyKey; emoji: string; icon: string }[] = [
  { key: "love_points", emoji: "Heart", icon: "Heart" },
  { key: "scratch_tokens", emoji: "Sparkles", icon: "Sparkles" },
  { key: "fire_tokens", emoji: "Flame", icon: "Flame" },
];

export interface GameModeDef {
  id: string;
  emoji: string;
  icon: string;
  status: "coming_next" | "playable";
}

export const GAME_MODES: GameModeDef[] = [
  { id: "couple_board", emoji: "Dices", icon: "Dices", status: "playable" },
  { id: "know_me", emoji: "Brain", icon: "Brain", status: "playable" },
  { id: "position_cards", emoji: "LayoutGrid", icon: "LayoutGrid", status: "playable" },
  { id: "scratch_night", emoji: "Sparkles", icon: "Sparkles", status: "playable" },
  { id: "dare_battle", emoji: "Flame", icon: "Flame", status: "playable" },
  { id: "lucky_night", emoji: "CircleDashed", icon: "CircleDashed", status: "playable" },
];

export const STORAGE_KEY = "after-hours:state:v1";
