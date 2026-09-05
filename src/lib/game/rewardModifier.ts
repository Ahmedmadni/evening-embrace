import { localPlayStorage } from "./localPlayStorage";
/**
 * AFTER HOURS — Fire Reward Modifier core (Phase 7A).
 *
 * A per-round, per-player modifier that doubles POSITIVE Love Points only.
 * This module is intentionally standalone: no game engine imports it yet.
 * It owns its own versioned localStorage slice and never touches the wallet
 * storage directly — wallet mutations always go through store callbacks.
 */

import type { PlayerSlot } from "./types";

export const REWARD_MODIFIER_STORAGE_KEY = "after-hours:reward-modifier:v1";

export const FIRE_BOOST_COST = 1;

export type RewardModifierType = "double_love";

export interface RewardModifier {
  sessionId: string;
  roundId: string;
  /** Player slot ("player1" | "player2") — the app's stable player identity. */
  playerId: PlayerSlot;
  type: RewardModifierType;
  /** The Fire Token was actually spent (wallet debited). */
  committed: boolean;
  /** The modifier has already been applied to a reward. */
  consumed: boolean;
}

interface ModifierFile {
  version: 1;
  modifiers: RewardModifier[];
}

const EMPTY: ModifierFile = { version: 1, modifiers: [] };

function isModifier(value: unknown): value is RewardModifier {
  const m = value as Partial<RewardModifier> | null;
  return (
    !!m &&
    typeof m.sessionId === "string" &&
    typeof m.roundId === "string" &&
    (m.playerId === "player1" || m.playerId === "player2") &&
    m.type === "double_love" &&
    typeof m.committed === "boolean" &&
    typeof m.consumed === "boolean"
  );
}

/** Tolerant read — unknown/legacy/corrupt payloads degrade to "no modifiers". */
function read(): ModifierFile {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localPlayStorage.getItem(REWARD_MODIFIER_STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<ModifierFile>;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.modifiers)) return EMPTY;
    return { version: 1, modifiers: parsed.modifiers.filter(isModifier) };
  } catch {
    return EMPTY;
  }
}

function write(file: ModifierFile) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(REWARD_MODIFIER_STORAGE_KEY, JSON.stringify(file));
  } catch {
    /* storage unavailable — modifier stays in memory for this tick only */
  }
}

const sameKey = (m: RewardModifier, sessionId: string, roundId: string, playerId: PlayerSlot) =>
  m.sessionId === sessionId && m.roundId === roundId && m.playerId === playerId;

export interface ModifierKey {
  sessionId: string;
  roundId: string;
  playerId: PlayerSlot;
}

/**
 * Returns the modifier for this session/round/player if it exists and has not
 * been consumed yet. Survives refresh because it is read from storage.
 */
export function getActiveModifier(key: ModifierKey): RewardModifier | null {
  const found = read().modifiers.find(
    (m) => sameKey(m, key.sessionId, key.roundId, key.playerId) && m.committed && !m.consumed,
  );
  return found ?? null;
}

/** Any record (consumed or not) for this key — used for exactly-once checks. */
export function getModifierRecord(key: ModifierKey): RewardModifier | null {
  return read().modifiers.find((m) => sameKey(m, key.sessionId, key.roundId, key.playerId)) ?? null;
}

export type ArmResult =
  | { ok: true; modifier: RewardModifier; alreadyArmed: boolean }
  | { ok: false; reason: "insufficient_fire" | "already_used" };

/**
 * Arms the Fire boost for one round.
 *
 * `spend` must be the store's `spendCurrency` (returns false when the wallet
 * can't afford it). The record is written ONLY after a successful debit, and
 * an existing armed record short-circuits before spending — so rapid clicks
 * can never spend twice.
 */
export function armFireBoost(key: ModifierKey, spend: (amount: number) => boolean): ArmResult {
  const existing = getModifierRecord(key);
  if (existing?.consumed) return { ok: false, reason: "already_used" };
  if (existing?.committed) return { ok: true, modifier: existing, alreadyArmed: true };

  if (!spend(FIRE_BOOST_COST)) return { ok: false, reason: "insufficient_fire" };

  const modifier: RewardModifier = {
    sessionId: key.sessionId,
    roundId: key.roundId,
    playerId: key.playerId,
    type: "double_love",
    committed: true,
    consumed: false,
  };
  const file = read();
  write({
    version: 1,
    modifiers: [
      ...file.modifiers.filter((m) => !sameKey(m, key.sessionId, key.roundId, key.playerId)),
      modifier,
    ],
  });
  return { ok: true, modifier, alreadyArmed: false };
}

/** Marks the modifier consumed. Idempotent: a second call returns false. */
export function consumeModifier(key: ModifierKey): boolean {
  const file = read();
  const target = file.modifiers.find(
    (m) => sameKey(m, key.sessionId, key.roundId, key.playerId) && m.committed && !m.consumed,
  );
  if (!target) return false;
  write({
    version: 1,
    modifiers: file.modifiers.map((m) => (m === target ? { ...m, consumed: true } : m)),
  });
  return true;
}

/** Removes records. Scope to a session, or clear everything when omitted. */
export function clearModifier(scope?: { sessionId: string; roundId?: string }) {
  if (!scope) {
    write(EMPTY);
    return;
  }
  const file = read();
  write({
    version: 1,
    modifiers: file.modifiers.filter(
      (m) =>
        m.sessionId !== scope.sessionId ||
        (scope.roundId !== undefined && m.roundId !== scope.roundId),
    ),
  });
}

export interface LoveRewardResult {
  /** Points to actually grant. */
  points: number;
  /** Original, pre-modifier amount. */
  base: number;
  /** True when the Fire boost was applied and consumed on this call. */
  boosted: boolean;
}

/**
 * Applies the active Fire boost to a Love Points reward.
 *
 * Doubles POSITIVE Love Points only:
 * - penalties (<= 0) pass through untouched and never consume the modifier
 * - tokens, movement and any non-Love reward must not be routed through here
 *
 * The modifier is consumed atomically before returning, so a duplicated call
 * (double click, re-render, refresh replay) yields the base amount.
 */
export function applyLoveReward(key: ModifierKey, basePoints: number): LoveRewardResult {
  if (!Number.isFinite(basePoints) || basePoints <= 0) {
    return { points: basePoints, base: basePoints, boosted: false };
  }
  const active = getActiveModifier(key);
  if (!active) return { points: basePoints, base: basePoints, boosted: false };
  if (!consumeModifier(key)) return { points: basePoints, base: basePoints, boosted: false };
  return { points: basePoints * 2, base: basePoints, boosted: true };
}
