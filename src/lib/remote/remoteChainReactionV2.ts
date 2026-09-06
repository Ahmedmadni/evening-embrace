import { useCallback, useEffect, useMemo, useState } from "react";
import { activePositionIds } from "@/lib/game/positionDeck";
import { QUESTIONS } from "@/lib/game/questions";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type ChainSlot = "player1" | "player2";
export type ChainModuleKind = "know_me" | "dare" | "dice" | "position" | "command";
export type ChainModuleDecision = "accept" | "change" | "soft_pass";
export type ChainCashoutChoice = "continue" | "cash_out" | "break_chain";
export type ChainModule = {
  key: string;
  kind: ChainModuleKind;
  id: string;
  basePoints: number;
  text?: string | undefined;
  intensity?: string | undefined;
  ownerSlot?: ChainSlot | undefined;
  target?: number | undefined;
  options?: number[] | undefined;
};
export type ChainRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: ChainSlot;
  state: Record<string, unknown>;
};
export type ChainAssets = {
  sessionId: string;
  mySlot: ChainSlot;
  phase: string;
  myChoiceLocked: boolean;
  partnerChoiceLocked: boolean;
  allowedModuleKinds: ChainModuleKind[];
};
type ActionResult = { runtime: ChainRuntime | null; error: string | null };

function isKind(value: unknown): value is ChainModuleKind {
  return value === "know_me" || value === "dare" || value === "dice" || value === "position" || value === "command";
}

export function normalizeChainModule(value: unknown): ChainModule | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (!isKind(raw["kind"]) || typeof raw["key"] !== "string"
      || (typeof raw["id"] !== "string" && typeof raw["id"] !== "number")) return null;
  const owner = raw["ownerSlot"];
  return {
    key: raw["key"], kind: raw["kind"], id: String(raw["id"]),
    basePoints: typeof raw["basePoints"] === "number" ? raw["basePoints"] : 20,
    text: typeof raw["text"] === "string" ? raw["text"] : undefined,
    intensity: typeof raw["intensity"] === "string" ? raw["intensity"] : undefined,
    ownerSlot: owner === "player1" || owner === "player2" ? owner : undefined,
    target: typeof raw["target"] === "number" ? raw["target"] : undefined,
    options: Array.isArray(raw["options"])
      ? raw["options"].filter((item): item is number => typeof item === "number" && Number.isInteger(item)) : undefined,
  };
}

function normalizeRuntime(value: unknown): ChainRuntime | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>; const mySlot = raw["mySlot"]; const status = raw["status"];
  if (raw["gameId"] !== "chain_reaction" || (mySlot !== "player1" && mySlot !== "player2")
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

function normalizeAssets(value: unknown): ChainAssets | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>; const mySlot = raw["mySlot"];
  if (typeof raw["sessionId"] !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;
  return {
    sessionId: raw["sessionId"], mySlot,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "module_vote",
    myChoiceLocked: raw["myChoiceLocked"] === true,
    partnerChoiceLocked: raw["partnerChoiceLocked"] === true,
    allowedModuleKinds: Array.isArray(raw["allowedModuleKinds"])
      ? raw["allowedModuleKinds"].filter(isKind) : [],
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في سلسلة التفاعل. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("already locked")) return "اختيارك اتقفل بالفعل.";
  if (message.includes("no mutual modules")) return "محتاجين محتوى مشترك مؤهل لبدء السلسلة.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  return "حصلت مشكلة في مزامنة سلسلة التفاعل. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteChainReactionV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_chain_reaction_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
    p_question_ids: QUESTIONS.filter((question) => question.enabled).map((question) => question.id),
  });
}

export function voteRemoteChainModuleV2(runtime: ChainRuntime, decision: ChainModuleDecision, positionId?: number) {
  return runtimeRpc("remote_chain_reaction_module_vote_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_decision: decision,
    p_position_id: decision === "accept" ? positionId ?? null : null,
  });
}

export function voteRemoteChainCashoutV2(runtime: ChainRuntime, choice: ChainCashoutChoice, nextModule?: ChainModuleKind) {
  return runtimeRpc("remote_chain_reaction_cashout_vote_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_choice: choice,
    p_next_module: choice === "continue" ? nextModule ?? null : null,
  });
}

export async function endRemoteChainReactionV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId, p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteChainReactionV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<ChainRuntime | null>(null);
  const [assets, setAssets] = useState<ChainAssets | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);
  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) { setRuntime(null); setAssets(null); return; }
    setLoading(true);
    const [runtimeResult, assetResult] = await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId }),
      supabase.rpc("get_remote_chain_reaction_assets_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || assetResult.error) setError(friendlyError(runtimeResult.error?.message ?? assetResult.error?.message));
    else { setRuntime(normalizeRuntime(runtimeResult.data)); setAssets(normalizeAssets(assetResult.data)); setError(null); }
    setLoading(false);
  }, [sessionId, supabase, user]);
  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);
  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase.channel(`chain-reaction-v2:${sessionId}:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_night_game_runtime_v2", filter: `session_id=eq.${sessionId}` }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);
  return { runtime, assets, loading, error, refresh };
}
