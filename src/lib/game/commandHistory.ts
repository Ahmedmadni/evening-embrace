import { localPlayStorage } from "./localPlayStorage";
import type { CommandCard } from "./commandDeck";
import type { CommandSessionExecution } from "./commandSession";

export const COMMAND_HISTORY_STORAGE_KEY = "after-hours:command-history:v1";
const MAX_HISTORY_ENTRIES = 500;

export interface CommandHistoryEntry {
  id: string;
  commandId: string;
  text: string;
  createdBy: "player1" | "player2";
  intensity: CommandCard["intensity"];
  sessionId: string;
  coupleId: string | null;
  playerNames: [string, string] | null;
  outcome: CommandSessionExecution["outcome"];
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
}

interface CommandHistoryState {
  version: 1;
  entries: CommandHistoryEntry[];
}

function isEntry(value: unknown): value is CommandHistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Partial<CommandHistoryEntry>;
  return (
    typeof entry.id === "string" &&
    typeof entry.commandId === "string" &&
    typeof entry.text === "string" &&
    typeof entry.sessionId === "string" &&
    typeof entry.completedAt === "string"
  );
}

export function loadCommandHistory(): CommandHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localPlayStorage.getItem(COMMAND_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<CommandHistoryState>;
    if (parsed.version !== 1 || !Array.isArray(parsed.entries)) return [];
    return parsed.entries.filter(isEntry).map((entry) => ({
      ...entry,
      createdBy: entry.createdBy === "player2" ? "player2" : "player1",
      intensity:
        entry.intensity === "romantic" || entry.intensity === "very_bold"
          ? entry.intensity
          : "bold",
      coupleId: typeof entry.coupleId === "string" ? entry.coupleId : null,
      playerNames:
        Array.isArray(entry.playerNames) && entry.playerNames.length === 2
          ? [String(entry.playerNames[0]), String(entry.playerNames[1])]
          : null,
      outcome: entry.outcome === "skip" ? "skip" : "done",
      favorite: entry.favorite === true,
      repeat: entry.repeat === true,
    }));
  } catch {
    return [];
  }
}

export function saveCommandHistory(entries: CommandHistoryEntry[]) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(
      COMMAND_HISTORY_STORAGE_KEY,
      JSON.stringify({ version: 1, entries: entries.slice(-MAX_HISTORY_ENTRIES) }),
    );
  } catch {
    /* history is helpful, not critical to the active round */
  }
}

export function appendCommandHistoryEntry(entry: CommandHistoryEntry) {
  const entries = loadCommandHistory();
  if (entries.some((item) => item.id === entry.id)) return;
  saveCommandHistory([...entries, entry]);
}

export function historyEntryFromCommandExecution(
  execution: CommandSessionExecution,
  card: CommandCard,
  context: {
    nightId: string;
    sessionId: string;
    coupleId: string | null;
    playerNames: [string, string] | null;
  },
): CommandHistoryEntry {
  return {
    id: `${context.nightId}:${execution.commandId}:${execution.completedAt}`,
    commandId: execution.commandId,
    text: card.text,
    createdBy: card.createdBy,
    intensity: card.intensity,
    sessionId: context.sessionId,
    coupleId: context.coupleId,
    playerNames: context.playerNames,
    outcome: execution.outcome,
    favorite: execution.favorite,
    repeat: execution.repeat,
    completedAt: execution.completedAt,
  };
}
