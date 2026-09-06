import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { activePositionIds } from "@/lib/game/positionDeck";
import { getSupabaseClient } from "@/lib/supabase/client";

export type TheDealSlot = "player1" | "player2";
export type TheDealDecision = "accept" | "change" | "soft_pass";
export type TheDealItem = {
  kind: "position" | "dare" | "command";
  id: string;
  value: number;
  text?: string | undefined;
  intensity?: string | undefined;
  ownerSlot?: TheDealSlot | undefined;
};
export type TheDealRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: TheDealSlot;
  state: Record<string, unknown>;
};
export type TheDealAssets = {
  sessionId: string;
  mySlot: TheDealSlot;
  phase: string;
  roundIndex: number;
  myHand: TheDealItem[];
  myOfferLocked: boolean;
  partnerOfferLocked: boolean;
  myDecisionLocked: boolean;
  partnerDecisionLocked: boolean;
};
type ActionResult = { runtime: TheDealRuntime | null; error: string | null };

export function normalizeTheDealItem(value: unknown): TheDealItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if ((raw["kind"] !== "position" && raw["kind"] !== "dare" && raw["kind"] !== "command")
      || (typeof raw["id"] !== "string" && typeof raw["id"] !== "number")
      || typeof raw["value"] !== "number") return null;
  const ownerSlot = raw["ownerSlot"];
  return {
    kind: raw["kind"] as TheDealItem["kind"], id: String(raw["id"]), value: raw["value"],
    text: typeof raw["text"] === "string" ? raw["text"] : undefined,
    intensity: typeof raw["intensity"] === "string" ? raw["intensity"] : undefined,
    ownerSlot: ownerSlot === "player1" || ownerSlot === "player2" ? ownerSlot : undefined,
  };
}

function normalizeRuntime(value: unknown): TheDealRuntime | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  if (raw["gameId"] !== "the_deal" || (mySlot !== "player1" && mySlot !== "player2")
      || (status !== "active" && status !== "completed")) return null;
  return {
    sessionId: typeof raw["sessionId"] === "string" ? raw["sessionId"] : "",
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    status, mySlot,
    state: raw["state"] && typeof raw["state"] === "object" && !Array.isArray(raw["state"])
      ? raw["state"] as Record<string, unknown> : {},
  };
}

function normalizeAssets(value: unknown): TheDealAssets | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  if (typeof raw["sessionId"] !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;
  return {
    sessionId: raw["sessionId"], mySlot,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "offering",
    roundIndex: typeof raw["roundIndex"] === "number" ? raw["roundIndex"] : 0,
    myHand: Array.isArray(raw["myHand"])
      ? raw["myHand"].map(normalizeTheDealItem).filter((item): item is TheDealItem => item !== null) : [],
    myOfferLocked: raw["myOfferLocked"] === true,
    partnerOfferLocked: raw["partnerOfferLocked"] === true,
    myDecisionLocked: raw["myDecisionLocked"] === true,
    partnerDecisionLocked: raw["partnerDecisionLocked"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في الصفقة. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("already locked")) return "اختيارك اتقفل بالفعل في الجولة دي.";
  if (message.includes("not in your hand")) return "البطاقة دي لم تعد في مجموعتك.";
  if (message.includes("needs ten eligible items")) return "محتاجين 10 بطاقات مشتركة مؤهلة على الأقل.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  return "حصلت مشكلة في مزامنة الصفقة. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteTheDealV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_the_deal_v2", {
    p_session_id: sessionId, p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
  });
}
export function offerRemoteTheDealV2(runtime: TheDealRuntime, item: TheDealItem) {
  return runtimeRpc("remote_the_deal_offer_v2", {
    p_session_id: runtime.sessionId, p_expected_runtime_revision: runtime.runtimeRevision,
    p_item_key: `${item.kind}:${item.id}`,
  });
}
export function decideRemoteTheDealV2(runtime: TheDealRuntime, decision: TheDealDecision) {
  return runtimeRpc("remote_the_deal_decide_v2", {
    p_session_id: runtime.sessionId, p_expected_runtime_revision: runtime.runtimeRevision,
    p_decision: decision,
  });
}
export function advanceRemoteTheDealV2(runtime: TheDealRuntime) {
  return runtimeRpc("remote_the_deal_advance_v2", {
    p_session_id: runtime.sessionId, p_expected_runtime_revision: runtime.runtimeRevision,
  });
}
export async function endRemoteTheDealV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId, p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteTheDealV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<TheDealRuntime | null>(null);
  const [assets, setAssets] = useState<TheDealAssets | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);
  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) { setRuntime(null); setAssets(null); return; }
    setLoading(true);
    const [runtimeResult, assetResult] = await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId }),
      supabase.rpc("get_remote_the_deal_assets_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || assetResult.error) setError(friendlyError(runtimeResult.error?.message ?? assetResult.error?.message));
    else { setRuntime(normalizeRuntime(runtimeResult.data)); setAssets(normalizeAssets(assetResult.data)); setError(null); }
    setLoading(false);
  }, [sessionId, supabase, user]);
  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);
  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase.channel(`the-deal-v2:${sessionId}:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_night_game_runtime_v2", filter: `session_id=eq.${sessionId}` }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);
  return { runtime, assets, loading, error, refresh };
}
