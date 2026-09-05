import { localPlayStorage } from "./localPlayStorage";
import type { PlayerSlot } from "./types";

export type CommandIntensity = "romantic" | "bold" | "very_bold";
export type CommandSourceFilter = "mine" | "partner" | "all";

export interface CommandCard {
  id: string;
  text: string;
  createdBy: PlayerSlot;
  intensity: CommandIntensity;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommandDeckState {
  version: 1;
  cards: CommandCard[];
  cycleRemainingIds: string[];
  cycleCompletedIds: string[];
}

export interface CommandNightState {
  version: 1;
  id: string;
  sessionId: string;
  offeredIds: string[];
  selectedIds: string[];
  createdAt: string;
  updatedAt: string;
}

export const COMMAND_DECK_STORAGE_KEY = "after-hours:command-deck:v1";
export const COMMAND_NIGHT_STORAGE_KEY = "after-hours:command-night:v1";
export const COMMAND_HAND_SIZE = 6;

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

function randomInt(max: number): number {
  if (max <= 0) return 0;
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) % max;
  }
  return Math.floor(Math.random() * max);
}

function shuffle<T>(items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

export function createCommandDeckState(): CommandDeckState {
  return { version: 1, cards: [], cycleRemainingIds: [], cycleCompletedIds: [] };
}

export function normalizeCommandDeckState(raw: unknown): CommandDeckState {
  if (!raw || typeof raw !== "object") return createCommandDeckState();
  const parsed = raw as Partial<CommandDeckState>;
  const cards = Array.isArray(parsed.cards)
    ? parsed.cards.filter(
        (card): card is CommandCard =>
          !!card &&
          typeof card.id === "string" &&
          typeof card.text === "string" &&
          (card.createdBy === "player1" || card.createdBy === "player2"),
      )
    : [];
  const activeIds = new Set(cards.filter((card) => card.active).map((card) => card.id));
  const completed = Array.isArray(parsed.cycleCompletedIds)
    ? parsed.cycleCompletedIds.filter((id) => typeof id === "string" && activeIds.has(id))
    : [];
  const remaining = Array.isArray(parsed.cycleRemainingIds)
    ? parsed.cycleRemainingIds.filter(
        (id) => typeof id === "string" && activeIds.has(id) && !completed.includes(id),
      )
    : [];
  const known = new Set([...remaining, ...completed]);
  const newIds = [...activeIds].filter((id) => !known.has(id));
  return {
    version: 1,
    cards,
    cycleRemainingIds: shuffle([...remaining, ...newIds]),
    cycleCompletedIds: completed,
  };
}

export function loadCommandDeckState(): CommandDeckState {
  if (typeof window === "undefined") return createCommandDeckState();
  try {
    const raw = localPlayStorage.getItem(COMMAND_DECK_STORAGE_KEY);
    return raw ? normalizeCommandDeckState(JSON.parse(raw)) : createCommandDeckState();
  } catch {
    return createCommandDeckState();
  }
}

export function saveCommandDeckState(state: CommandDeckState) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(COMMAND_DECK_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* local mode keeps state in memory if storage is unavailable */
  }
}

export function upsertCommandCard(
  state: CommandDeckState,
  input: {
    id?: string;
    text: string;
    createdBy: PlayerSlot;
    intensity: CommandIntensity;
    active?: boolean;
  },
): CommandDeckState {
  const text = input.text.trim();
  if (!text) return state;
  const now = new Date().toISOString();
  const existing = input.id ? state.cards.find((card) => card.id === input.id) : undefined;
  const card: CommandCard = existing
    ? {
        ...existing,
        text,
        createdBy: input.createdBy,
        intensity: input.intensity,
        active: input.active ?? existing.active,
        updatedAt: now,
      }
    : {
        id: uid(),
        text,
        createdBy: input.createdBy,
        intensity: input.intensity,
        active: input.active ?? true,
        createdAt: now,
        updatedAt: now,
      };
  const cards = existing
    ? state.cards.map((item) => (item.id === card.id ? card : item))
    : [...state.cards, card];
  return normalizeCommandDeckState({ ...state, cards });
}

export function deleteCommandCard(state: CommandDeckState, id: string): CommandDeckState {
  return normalizeCommandDeckState({ ...state, cards: state.cards.filter((card) => card.id !== id) });
}

export function toggleCommandCard(state: CommandDeckState, id: string): CommandDeckState {
  return normalizeCommandDeckState({
    ...state,
    cards: state.cards.map((card) =>
      card.id === id ? { ...card, active: !card.active, updatedAt: new Date().toISOString() } : card,
    ),
  });
}

function refreshCycleIfNeeded(state: CommandDeckState): CommandDeckState {
  const activeIds = state.cards.filter((card) => card.active).map((card) => card.id);
  const usableRemaining = state.cycleRemainingIds.filter((id) => activeIds.includes(id));
  if (usableRemaining.length > 0 || activeIds.length === 0) {
    return { ...state, cycleRemainingIds: usableRemaining };
  }
  return {
    ...state,
    cycleRemainingIds: shuffle(activeIds),
    cycleCompletedIds: [],
  };
}

export function createCommandNightState(sessionId: string): CommandNightState {
  const now = new Date().toISOString();
  return {
    version: 1,
    id: uid(),
    sessionId,
    offeredIds: [],
    selectedIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function loadCommandNightState(sessionId: string): CommandNightState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(COMMAND_NIGHT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CommandNightState>;
    if (
      parsed.version !== 1 ||
      typeof parsed.id !== "string" ||
      parsed.sessionId !== sessionId ||
      !Array.isArray(parsed.offeredIds) ||
      !Array.isArray(parsed.selectedIds)
    ) {
      return null;
    }
    return parsed as CommandNightState;
  } catch {
    return null;
  }
}

export function saveCommandNightState(state: CommandNightState | null) {
  if (typeof window === "undefined") return;
  try {
    if (state) localPlayStorage.setItem(COMMAND_NIGHT_STORAGE_KEY, JSON.stringify(state));
    else localPlayStorage.removeItem(COMMAND_NIGHT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function clearCommandNightState() {
  saveCommandNightState(null);
}

function matchesSource(card: CommandCard, viewer: PlayerSlot, source: CommandSourceFilter): boolean {
  if (source === "all") return true;
  if (source === "mine") return card.createdBy === viewer;
  return card.createdBy !== viewer;
}

/**
 * Returns up to six face-down candidates. Every candidate shown is remembered
 * in offeredIds so it cannot appear again during the same game night, even if
 * it was not selected.
 */
export function dealCommandCandidates(
  deckInput: CommandDeckState,
  night: CommandNightState,
  viewer: PlayerSlot,
  source: CommandSourceFilter = "all",
  handSize: number = COMMAND_HAND_SIZE,
): { deck: CommandDeckState; night: CommandNightState; cards: CommandCard[] } {
  const deck = refreshCycleIfNeeded(normalizeCommandDeckState(deckInput));
  const offered = new Set(night.offeredIds);
  const byId = new Map(deck.cards.map((card) => [card.id, card]));
  const candidateIds = deck.cycleRemainingIds
    .filter((id) => {
      const card = byId.get(id);
      return !!card && card.active && !offered.has(id) && matchesSource(card, viewer, source);
    })
    .slice(0, Math.max(1, handSize));
  const nextNight: CommandNightState = {
    ...night,
    offeredIds: Array.from(new Set([...night.offeredIds, ...candidateIds])),
    updatedAt: new Date().toISOString(),
  };
  return {
    deck,
    night: nextNight,
    cards: candidateIds.map((id) => byId.get(id)).filter((card): card is CommandCard => !!card),
  };
}

/**
 * Selecting a command consumes it from the long-lived cycle. It cannot be
 * suggested again until every active command has been consumed and a fresh
 * cycle starts.
 */
export function selectCommandCard(
  deckInput: CommandDeckState,
  night: CommandNightState,
  id: string,
): { deck: CommandDeckState; night: CommandNightState; card: CommandCard | null } {
  const deck = refreshCycleIfNeeded(normalizeCommandDeckState(deckInput));
  const card = deck.cards.find((item) => item.id === id && item.active) ?? null;
  if (!card || !night.offeredIds.includes(id) || !deck.cycleRemainingIds.includes(id)) {
    return { deck, night, card: null };
  }
  return {
    card,
    deck: {
      ...deck,
      cycleRemainingIds: deck.cycleRemainingIds.filter((candidateId) => candidateId !== id),
      cycleCompletedIds: [...deck.cycleCompletedIds, id],
    },
    night: {
      ...night,
      selectedIds: [...night.selectedIds, id],
      updatedAt: new Date().toISOString(),
    },
  };
}
