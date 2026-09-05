import { localPlayStorage } from "./localPlayStorage";
import type { PositionNightExecution, PositionRating } from "./positionNight";

export const POSITION_HISTORY_STORAGE_KEY = "after-hours:position-history:v1";
const MAX_HISTORY_ENTRIES = 500;

export interface PositionHistoryEntry {
  id: string;
  positionId: number;
  sessionId: string | null;
  coupleId: string | null;
  playerNames: [string, string] | null;
  source: "position_night" | "board_reward" | "director";
  durationMs: number;
  rating: PositionRating | null;
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
}

interface PositionHistoryState {
  version: 1;
  entries: PositionHistoryEntry[];
}

export interface PositionHistoryInsights {
  totalExecutions: number;
  totalDurationMs: number;
  favoriteCount: number;
  repeatCount: number;
  highestRatedPositionId: number | null;
  longestPositionId: number | null;
  mostUsedPositionId: number | null;
}

function emptyState(): PositionHistoryState {
  return { version: 1, entries: [] };
}

function isEntry(value: unknown): value is PositionHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<PositionHistoryEntry>;
  return (
    typeof entry.id === "string" &&
    typeof entry.positionId === "number" &&
    typeof entry.durationMs === "number" &&
    typeof entry.completedAt === "string"
  );
}

export function loadPositionHistory(): PositionHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localPlayStorage.getItem(POSITION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<PositionHistoryState>;
    if (parsed.version !== 1 || !Array.isArray(parsed.entries)) return [];
    return parsed.entries.filter(isEntry).map((entry) => ({
      ...entry,
      favorite: entry.favorite === true,
      repeat: entry.repeat === true,
      sessionId: typeof entry.sessionId === "string" ? entry.sessionId : null,
      coupleId: typeof entry.coupleId === "string" ? entry.coupleId : null,
      playerNames:
        Array.isArray(entry.playerNames) && entry.playerNames.length === 2
          ? [String(entry.playerNames[0]), String(entry.playerNames[1])]
          : null,
      source:
        entry.source === "board_reward" || entry.source === "director"
          ? entry.source
          : "position_night",
    }));
  } catch {
    return [];
  }
}

export function savePositionHistory(entries: PositionHistoryEntry[]) {
  if (typeof window === "undefined") return;
  try {
    const state: PositionHistoryState = {
      version: 1,
      entries: entries.slice(-MAX_HISTORY_ENTRIES),
    };
    localPlayStorage.setItem(POSITION_HISTORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* history is helpful, not critical to the active game */
  }
}

export function appendPositionHistoryEntry(entry: PositionHistoryEntry) {
  const entries = loadPositionHistory();
  if (entries.some((item) => item.id === entry.id)) return;
  savePositionHistory([...entries, entry]);
}

export function historyEntryFromExecution(
  execution: PositionNightExecution,
  context: {
    nightId: string;
    sessionId: string | null;
    coupleId: string | null;
    playerNames: [string, string] | null;
    source?: PositionHistoryEntry["source"];
  },
): PositionHistoryEntry {
  return {
    id: `${context.nightId}:${execution.positionId}:${execution.completedAt}`,
    positionId: execution.positionId,
    sessionId: context.sessionId,
    coupleId: context.coupleId,
    playerNames: context.playerNames,
    source: context.source ?? "position_night",
    durationMs: execution.durationMs,
    rating: execution.rating,
    favorite: execution.favorite,
    repeat: execution.repeat,
    completedAt: execution.completedAt,
  };
}

const RATING_SCORE: Record<Exclude<PositionRating, null>, number> = {
  love: 4,
  good: 3,
  okay: 2,
  skip: 1,
};

export function summarizePositionHistory(
  entries: PositionHistoryEntry[] = loadPositionHistory(),
): PositionHistoryInsights {
  if (entries.length === 0) {
    return {
      totalExecutions: 0,
      totalDurationMs: 0,
      favoriteCount: 0,
      repeatCount: 0,
      highestRatedPositionId: null,
      longestPositionId: null,
      mostUsedPositionId: null,
    };
  }

  const byPosition = new Map<
    number,
    { count: number; durationMs: number; ratingTotal: number; ratingCount: number }
  >();

  for (const entry of entries) {
    const current = byPosition.get(entry.positionId) ?? {
      count: 0,
      durationMs: 0,
      ratingTotal: 0,
      ratingCount: 0,
    };
    current.count += 1;
    current.durationMs += entry.durationMs;
    if (entry.rating) {
      current.ratingTotal += RATING_SCORE[entry.rating];
      current.ratingCount += 1;
    }
    byPosition.set(entry.positionId, current);
  }

  const rows = Array.from(byPosition.entries());
  const mostUsedPositionId = rows.sort((a, b) => b[1].count - a[1].count)[0]?.[0] ?? null;
  const longestPositionId = rows.sort((a, b) => b[1].durationMs - a[1].durationMs)[0]?.[0] ?? null;
  const highestRatedPositionId =
    rows
      .filter(([, value]) => value.ratingCount > 0)
      .sort(
        (a, b) =>
          b[1].ratingTotal / b[1].ratingCount - a[1].ratingTotal / a[1].ratingCount,
      )[0]?.[0] ?? null;

  return {
    totalExecutions: entries.length,
    totalDurationMs: entries.reduce((sum, entry) => sum + entry.durationMs, 0),
    favoriteCount: entries.filter((entry) => entry.favorite).length,
    repeatCount: entries.filter((entry) => entry.repeat).length,
    highestRatedPositionId,
    longestPositionId,
    mostUsedPositionId,
  };
}
