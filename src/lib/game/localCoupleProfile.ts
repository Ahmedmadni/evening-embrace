import type { PlayerColor } from "./types";

const LOCAL_COUPLE_PROFILE_KEY = "after-hours:local-couple-profile:v1";

export type SavedLocalPlayer = {
  name: string;
  emoji: string;
  color: PlayerColor;
};

export type SavedLocalCoupleProfile = {
  version: 1;
  player1: SavedLocalPlayer;
  player2: SavedLocalPlayer;
  savedAt: string;
};

function validPlayer(value: unknown): value is SavedLocalPlayer {
  if (!value || typeof value !== "object") return false;
  const player = value as Partial<SavedLocalPlayer>;
  return Boolean(
    typeof player.name === "string" &&
      player.name.trim() &&
      typeof player.emoji === "string" &&
      typeof player.color === "string",
  );
}

export function loadLocalCoupleProfile(): SavedLocalCoupleProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_COUPLE_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedLocalCoupleProfile>;
    if (parsed.version !== 1 || !validPlayer(parsed.player1) || !validPlayer(parsed.player2)) {
      return null;
    }
    return {
      version: 1,
      player1: parsed.player1,
      player2: parsed.player2,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveLocalCoupleProfile(player1: SavedLocalPlayer, player2: SavedLocalPlayer): boolean {
  if (typeof window === "undefined") return false;
  try {
    const value: SavedLocalCoupleProfile = {
      version: 1,
      player1: { ...player1, name: player1.name.trim() },
      player2: { ...player2, name: player2.name.trim() },
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(LOCAL_COUPLE_PROFILE_KEY, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalCoupleProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LOCAL_COUPLE_PROFILE_KEY);
  } catch {
    // Storage may be blocked; the current in-memory night remains usable.
  }
}
