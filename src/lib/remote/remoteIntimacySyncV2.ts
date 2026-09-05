+import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { activePositionIds } from "@/lib/game/positionDeck";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  normalizeMidnightDraftItem,
  type MidnightDraftItem,
  type MidnightDraftSlot,
} from "@/lib/remote/remoteMidnightDraftV2";

export type IntimacySyncSlot = MidnightDraftSlot;
export type IntimacySyncItem = MidnightDraftItem;
export type IntimacySyncChoice = "option_a" | "option_b" | "soft_pass";

export type IntimacySyncRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: IntimacySyncSlot;
  state: Record<string, unknown>;
};

export type IntimacySyncAssets = {
  sessionId: string;
  mySlot: IntimacySyncSlot;
  phase: string;
  roundIndex: number;
  myChoiceLocked: boolean;
  partnerChoiceLocked: boolean;
  bothChoicesLocked: boolean;
};

type ActionResult = {
  runtime: IntimacySyncRuntime | null;
  error: string | null;
};

function normalizeRuntime(value: unknown): IntimacySyncRuntime | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  if (raw["gameId"] !== "intimacy_sync") return null;
  if ((mySlot !== "player1" && mySlot !== "player2") || (status !== "active" && status !== "completed")) return null;
  return {
    sessionId: typeof raw["sessionId"] === "string" ? raw["sessionId"] : "",
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    status,
    mySlot,
    state: raw["state"] && typeof raw["state"] === "object" && !Array.isArray(raw["state"])
      ? raw["state"] as Record<string, unknown>
      : {},
  };
}

function normalizeAssets(value: unknown): IntimacySyncAssets | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  if (typeof raw["sessionId"] !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;
  return {
    sessionId: raw["sessionId"],
    mySlot,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "choosing",
    roundIndex: typeof raw["roundIndex"] === "number" ? raw["roundIndex"] : 0,
    myChoiceLocked: raw["myChoiceLocked"] === true,
    partnerChoiceLocked: raw["partnerChoiceLocked"] === true,
    bothChoicesLocked: raw["bothChoicesLocked"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في تزامن الحميمية. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("choice already locked")) return "اختيارك اتقفل بالفعل في الجولة دي.";
  if (message.includes("deadline not reached")) return "وقت الجولة لسه ما انتهيش.";
  if (message.includes("needs two eligible items")) return "لا توجد اختيارات مشتركة كافية لبدء اللعبة.";
  if (message.includes("no mutual assets")) return "إعدادات السهرة لا تحتوي على محتوى مشترك للعبة.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  return "حصلت مشكلة في مزامنة اللعبة. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteIntimacySyncV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_intimacy_sync_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
  });
}

export function chooseRemoteIntimacySyncV2(runtime: IntimacySyncRuntime, choice: IntimacySyncChoice) {
  return runtimeRpc("remote_intimacy_sync_choose_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_choice: choice,
  });
}

export function expireRemoteIntimacySyncV2(runtime: IntimacySyncRuntime) {
  return runtimeRpc("remote_intimacy_sync_timeout_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export function advanceRemoteIntimacySyncV2(runtime: IntimacySyncRuntime) {
  return runtimeRpc("remote_intimacy_sync_advance_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function endRemoteIntimacySyncV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function normalizeIntimacySyncItem(value: unknown): IntimacySyncItem | null {
  return normalizeMidnightDraftItem(value);
}

export function useRemoteIntimacySyncV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<IntimacySyncRuntime | null>(null);
  const [assets, setAssets] = useState<IntimacySyncAssets | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setRuntime(null);
      setAssets(null);
      return;
    }
    setLoading(true);
    const [runtimeResult, assetResult] = await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId }),
      supabase.rpc("get_remote_intimacy_sync_assets_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || assetResult.error) {
      setError(friendlyError(runtimeResult.error?.message ?? assetResult.error?.message));
    } else {
      setRuntime(normalizeRuntime(runtimeResult.data));
      setAssets(normalizeAssets(assetResult.data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);

  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase
      .channel(`intimacy-sync-v2:${sessionId}:${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "remote_night_game_runtime_v2", filter: `session_id=eq.${sessionId}` },
        () => void refresh(),
      )
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  return { runtime, assets, loading, error, refresh };
}

