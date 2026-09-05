import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { activePositionIds } from "@/lib/game/positionDeck";
import { getSupabaseClient } from "@/lib/supabase/client";

export type MidnightDraftSlot = "player1" | "player2";
export type MidnightDraftKind = "position" | "dare" | "command";

export type MidnightDraftItem = {
  kind: MidnightDraftKind;
  id: string;
  text?: string | undefined;
  intensity?: string | undefined;
  ownerSlot?: MidnightDraftSlot | undefined;
};

export type MidnightDraftRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: MidnightDraftSlot;
  state: Record<string, unknown>;
};

export type MidnightDraftAssets = {
  sessionId: string;
  mySlot: MidnightDraftSlot;
  phase: string;
  roundIndex: number;
  myPack: MidnightDraftItem[];
  myPickLocked: boolean;
  partnerPickLocked: boolean;
  bothPicksLocked: boolean;
};

type ActionResult = {
  runtime: MidnightDraftRuntime | null;
  error: string | null;
};

function isItem(value: unknown): value is MidnightDraftItem {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const raw = value as Record<string, unknown>;
  return (raw["kind"] === "position" || raw["kind"] === "dare" || raw["kind"] === "command")
    && (typeof raw["id"] === "string" || typeof raw["id"] === "number");
}

export function normalizeMidnightDraftItem(value: unknown): MidnightDraftItem | null {
  if (!isItem(value)) return null;
  const raw = value as unknown as Record<string, unknown>;
  const ownerSlot = raw["ownerSlot"];
  return {
    kind: raw["kind"] as MidnightDraftKind,
    id: String(raw["id"]),
    text: typeof raw["text"] === "string" ? raw["text"] : undefined,
    intensity: typeof raw["intensity"] === "string" ? raw["intensity"] : undefined,
    ownerSlot: ownerSlot === "player1" || ownerSlot === "player2" ? ownerSlot : undefined,
  };
}

function normalizeRuntime(value: unknown): MidnightDraftRuntime | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  if (raw["gameId"] !== "midnight_draft") return null;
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

function normalizeAssets(value: unknown): MidnightDraftAssets | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  if (typeof raw["sessionId"] !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;
  return {
    sessionId: raw["sessionId"],
    mySlot,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "drafting",
    roundIndex: typeof raw["roundIndex"] === "number" ? raw["roundIndex"] : 0,
    myPack: Array.isArray(raw["myPack"])
      ? raw["myPack"].map(normalizeMidnightDraftItem).filter((item): item is MidnightDraftItem => item !== null)
      : [],
    myPickLocked: raw["myPickLocked"] === true,
    partnerPickLocked: raw["partnerPickLocked"] === true,
    bothPicksLocked: raw["bothPicksLocked"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في مسودة منتصف الليل. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("already locked")) return "اختيارك اتقفل بالفعل في الجولة دي.";
  if (message.includes("not in your current pack")) return "العنصر ده لم يعد موجودًا في حزمتك الحالية.";
  if (message.includes("needs six eligible items")) return "لا توجد عناصر مشتركة كافية لبدء المسودة.";
  if (message.includes("no mutual assets")) return "إعدادات السهرة لا تحتوي على محتوى مشترك للمسودة.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  return "حصلت مشكلة في مزامنة مسودة منتصف الليل. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteMidnightDraftV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_midnight_draft_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
  });
}

export function pickRemoteMidnightDraftV2(runtime: MidnightDraftRuntime, itemKey: string) {
  return runtimeRpc("remote_midnight_draft_pick_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_item_key: itemKey,
  });
}

export async function endRemoteMidnightDraftV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteMidnightDraftV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<MidnightDraftRuntime | null>(null);
  const [assets, setAssets] = useState<MidnightDraftAssets | null>(null);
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
      supabase.rpc("get_remote_midnight_draft_assets_v2", { p_session_id: sessionId }),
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
      .channel(`midnight-draft-v2:${sessionId}:${user.id}`)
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
