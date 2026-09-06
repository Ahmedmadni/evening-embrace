import { useCallback, useEffect, useMemo, useState } from "react";
import { activePositionIds } from "@/lib/game/positionDeck";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type DoublePlayerSlot = "player1" | "player2";
export type DoubleModifier = "attack" | "defend";
export type DoubleStance = "risk" | "safe";

export type DoubleOrNothingRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: DoublePlayerSlot;
  currentTurn: DoublePlayerSlot | null;
  state: Record<string, unknown>;
};

export type DoubleModifierStatus = {
  choiceKey: string;
  matchNumber: number;
  myLocked: boolean;
  partnerLocked: boolean;
  bothLocked: boolean;
  revealed: boolean;
};

type ActionResult = { runtime: DoubleOrNothingRuntime | null; error: string | null };

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function normalizeRuntime(value: unknown): DoubleOrNothingRuntime | null {
  const raw = asObject(value);
  if (!raw || raw["gameId"] !== "double_or_nothing") return null;
  const mySlot = raw["mySlot"];
  const currentTurn = raw["currentTurn"];
  const status = raw["status"];
  if (
    typeof raw["sessionId"] !== "string"
    || (mySlot !== "player1" && mySlot !== "player2")
    || (currentTurn !== null && currentTurn !== "player1" && currentTurn !== "player2")
    || (status !== "active" && status !== "completed")
  ) return null;
  return {
    sessionId: raw["sessionId"],
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    status,
    mySlot,
    currentTurn,
    state: asObject(raw["state"]) ?? {},
  };
}

function normalizeModifierStatus(value: unknown): DoubleModifierStatus | null {
  const raw = asObject(value);
  if (!raw || typeof raw["choiceKey"] !== "string") return null;
  return {
    choiceKey: raw["choiceKey"],
    matchNumber: typeof raw["matchNumber"] === "number" ? raw["matchNumber"] : 1,
    myLocked: raw["myLocked"] === true,
    partnerLocked: raw["partnerLocked"] === true,
    bothLocked: raw["bothLocked"] === true,
    revealed: raw["revealed"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في Double or Nothing. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("not your double or nothing turn")) return "الدور الحالي لشريكك.";
  if (message.includes("modifier already locked")) return "اختيارك السري اتقفل بالفعل.";
  if (message.includes("no fire tokens left")) return "مفيش Fire Tokens متبقية لإعادة الرمية.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  if (message.includes("not active")) return "اللعبة غير نشطة حاليًا.";
  return "حصلت مشكلة في مزامنة Double or Nothing. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteDoubleOrNothingV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_double_or_nothing_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
  });
}

export async function submitRemoteDoubleModifierV2(runtime: DoubleOrNothingRuntime, modifier: DoubleModifier) {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc("remote_double_or_nothing_submit_modifier_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_modifier: modifier,
  });
  return { status: error ? null : normalizeModifierStatus(data), error: error ? friendlyError(error.message) : null };
}

export function chooseRemoteDoubleStanceV2(runtime: DoubleOrNothingRuntime, stance: DoubleStance) {
  return runtimeRpc("remote_double_or_nothing_choose_stance_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_stance: stance,
  });
}

export function chooseRemoteDoubleRerollV2(runtime: DoubleOrNothingRuntime, reroll: boolean) {
  return runtimeRpc("remote_double_or_nothing_reroll_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_reroll: reroll,
  });
}

export function nextRemoteDoubleMatchV2(runtime: DoubleOrNothingRuntime) {
  return runtimeRpc("remote_double_or_nothing_next_match_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function endRemoteDoubleOrNothingV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteDoubleOrNothingV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<DoubleOrNothingRuntime | null>(null);
  const [modifierStatus, setModifierStatus] = useState<DoubleModifierStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setRuntime(null);
      setModifierStatus(null);
      return;
    }
    setLoading(true);
    const [runtimeResult, statusResult] = await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId }),
      supabase.rpc("get_remote_double_or_nothing_modifier_status_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || statusResult.error) {
      setError(friendlyError(runtimeResult.error?.message ?? statusResult.error?.message));
    } else {
      setRuntime(normalizeRuntime(runtimeResult.data));
      setModifierStatus(normalizeModifierStatus(statusResult.data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);
  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase.channel(`double-or-nothing-v2:${sessionId}:${user.id}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "remote_night_game_runtime_v2",
        filter: `session_id=eq.${sessionId}`,
      }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  return { runtime, modifierStatus, loading, error, refresh };
}
