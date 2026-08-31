import type {
  CurrencyKey,
  DurationMode,
  GameLevel,
  PlayerColor,
  PreferenceCategory,
} from "./types";

export const PLAYER_COLORS: { key: PlayerColor; className: string }[] = [
  { key: "rose", className: "bg-primary" },
  { key: "wine", className: "bg-secondary" },
  { key: "champagne", className: "bg-champagne" },
  { key: "plum", className: "bg-level-after" },
  { key: "ember", className: "bg-level-hot" },
];

export const PLAYER_COLOR_CLASS: Record<PlayerColor, string> = {
  rose: "bg-primary",
  wine: "bg-secondary",
  champagne: "bg-champagne",
  plum: "bg-level-after",
  ember: "bg-level-hot",
};

export const AVATAR_EMOJIS = ["🌙", "🥂", "🖤", "🌹", "🔥", "✨", "🎴", "👑", "💫", "🍷"];

export const DURATIONS: { key: DurationMode; minutes: number | null; rounds: number }[] = [
  { key: "quick", minutes: 15, rounds: 3 },
  { key: "classic", minutes: 30, rounds: 5 },
  { key: "long_night", minutes: 60, rounds: 8 },
  { key: "unlimited", minutes: null, rounds: 12 },
];

export const LEVELS: { key: GameLevel; emoji: string; colorVar: string }[] = [
  { key: "romantic", emoji: "🌹", colorVar: "var(--level-romantic)" },
  { key: "hot", emoji: "🔥", colorVar: "var(--level-hot)" },
  { key: "after_hours", emoji: "🖤", colorVar: "var(--level-after)" },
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
  romance: "🌹",
  questions: "🧠",
  challenges: "🎯",
  surprise: "✨",
  private_rewards: "🎴",
  winners_choice: "👑",
  partners_choice: "💞",
  mystery: "🌙",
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

export const CURRENCIES: { key: CurrencyKey; emoji: string }[] = [
  { key: "love_points", emoji: "❤️" },
  { key: "scratch_tokens", emoji: "🎴" },
  { key: "command_tokens", emoji: "👑" },
  { key: "fire_tokens", emoji: "🔥" },
];

export interface GameModeDef {
  id: string;
  emoji: string;
  status: "coming_next" | "playable";
}

export const GAME_MODES: GameModeDef[] = [
  { id: "couple_board", emoji: "🎲", status: "playable" },
  { id: "know_me", emoji: "🧠", status: "playable" },
  { id: "position_cards", emoji: "🃏", status: "playable" },
  { id: "scratch_night", emoji: "🎴", status: "coming_next" },
  { id: "dare_battle", emoji: "🔥", status: "coming_next" },
  { id: "lucky_night", emoji: "🎰", status: "coming_next" },
];

export const STORAGE_KEY = "after-hours:state:v1";
