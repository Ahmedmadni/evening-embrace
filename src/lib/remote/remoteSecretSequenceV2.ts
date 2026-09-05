import { useCallback, useEffect, useMemo, useState } from "react";
import { DARES, DARE_CATEGORY_PREFERENCE_MAP, type DareCard } from "@/lib/game/dares";
import { activePositionIds } from "@/lib/game/positionDeck";
import type { GameLevel } from "@/lib/game/types";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type SecretSequenceKind = "position" | "dare" | "command";
export type SecretSequenceSlot = "player1" | "player2";
export type SecretSequenceStageChoice = SecretSequenceSlot | "skip";

export type SecretSequencePlanItem = {
  kind: SecretSequenceKind;
  id: string;
};

export type SecretSequencePublicItem = SecretSequencePlanItem & {
  text?: string | undefined;
  intensity?: string | undefined;
};

export type SecretSequenceRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: SecretSequenceSlot;
  state: Record<string, unknown>;
};

export type SecretSequenceCommand = {
  id: string;
  text: string;
  intensity: "romantic" | "bold" | "very_bold";
  selectionOrder: number;
};

export type SecretSequenceAssets = {
  sessionId: string;
  mySlot: SecretSequenceSlot;
  phase: string;
  stageIndex: number;
  effectiveLevel: GameLevel;
  mutualIds: string[];
  allowedKinds: SecretSequenceKind[];
  positionIds: number[];
  myCommands: SecretSequenceCommand[];
  myPlanLocked: boolean;
  partnerPlanLocked: boolean;
  bothPlansLocked: boolean;
  myStageVoteLocked: boolean;
  partnerStageVoteLocked: boolean;
};

type ActionResult = {
  runtime: SecretSequenceRuntime | null;
  error: string | null;
};

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function numberArray(value: unknown): number[] {
  return Array.isArray(value) ? value.filter((item): item is number => typeof item === "number" && Number.isInteger(item) && item > 0) : [];
}

function isKind(value: unknown): value is SecretSequenceKind {
  return value === "position" || value === "dare" || value === "command";
}

function normalizeRuntime(value: unknown): SecretSequenceRuntime | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (raw["gameId"] !== "secret_sequence") return null;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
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

function normalizeAssets(value: unknown): SecretSequenceAssets | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  if (typeof raw["sessionId"] !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;
  const commandsRaw = Array.isArray(raw["myCommands"]) ? raw["myCommands"] : [];
  const commands: SecretSequenceCommand[] = commandsRaw.flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    const command = value as Record<string, unknown>;
    const intensity = command["intensity"];
    if (
      typeof command["id"] !== "string"
      || typeof command["text"] !== "string"
      || (intensity !== "romantic" && intensity !== "bold" && intensity !== "very_bold")
    ) return [];
    return [{
      id: command["id"],
      text: command["text"],
      intensity,
      selectionOrder: typeof command["selectionOrder"] === "number" ? command["selectionOrder"] : 0,
    }];
  });
  const level = raw["effectiveLevel"];
  return {
    sessionId: raw["sessionId"],
    mySlot,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "planning",
    stageIndex: typeof raw["stageIndex"] === "number" ? raw["stageIndex"] : 0,
    effectiveLevel: level === "hot" || level === "after_hours" ? level : "romantic",
    mutualIds: stringArray(raw["mutualIds"]),
    allowedKinds: stringArray(raw["allowedKinds"]).filter(isKind),
    positionIds: numberArray(raw["positionIds"]),
    myCommands: commands,
    myPlanLocked: raw["myPlanLocked"] === true,
    partnerPlanLocked: raw["partnerPlanLocked"] === true,
    bothPlansLocked: raw["bothPlansLocked"] === true,
    myStageVoteLocked: raw["myStageVoteLocked"] === true,
    partnerStageVoteLocked: raw["partnerStageVoteLocked"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في الخطة السرية. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("already locked")) return "اختيارك اتقفل بالفعل ومينفعش يتغير في المرحلة دي.";
  if (message.includes("needs three items")) return "الخطة لازم تحتوي على 3 مراحل.";
  if (message.includes("duplicate secret sequence item")) return "مينفعش تكرر نفس العنصر داخل خطتك.";
  if (message.includes("not mutually allowed")) return "العنصر ده خارج الحدود المشتركة للسهرة.";
  if (message.includes("command item not available")) return "الحكم ده مش متاح في سهرتك الحالية.";
  if (message.includes("both secret sequence plans must be locked")) return "مستنيين الطرفين يقفلوا خطتهم الأول.";
  if (message.includes("two mutual asset types")) return "الخطة السرية تحتاج نوعين على الأقل من المحتوى المتوافق عليه.";
  return "حصلت مشكلة في مزامنة الخطة السرية. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export async function startRemoteSecretSequenceV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_secret_sequence_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
  });
}

export async function lockRemoteSecretSequencePlanV2(runtime: SecretSequenceRuntime, plan: SecretSequencePlanItem[]) {
  const result = await runtimeRpc("remote_secret_sequence_lock_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_plan: plan,
  });
  return { error: result.error };
}

export async function revealRemoteSecretSequenceStageV2(runtime: SecretSequenceRuntime) {
  return runtimeRpc("remote_secret_sequence_reveal_next_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function voteRemoteSecretSequenceStageV2(runtime: SecretSequenceRuntime, choice: SecretSequenceStageChoice) {
  return runtimeRpc("remote_secret_sequence_vote_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_choice: choice,
  });
}

export async function endRemoteSecretSequenceV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function eligibleSecretSequenceDares(assets: SecretSequenceAssets): DareCard[] {
  const allowedIntensity = assets.effectiveLevel === "after_hours" ? [1, 2, 3] : assets.effectiveLevel === "hot" ? [1, 2] : [1];
  const mutual = new Set(assets.mutualIds);
  return DARES.filter((dare) =>
    dare.enabled
    && allowedIntensity.includes(dare.intensity)
    && DARE_CATEGORY_PREFERENCE_MAP[dare.category].some((id) => mutual.has(id)),
  );
}

export function useRemoteSecretSequenceV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<SecretSequenceRuntime | null>(null);
  const [assets, setAssets] = useState<SecretSequenceAssets | null>(null);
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
      supabase.rpc("get_remote_secret_sequence_assets_v2", { p_session_id: sessionId }),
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
      .channel(`secret-sequence-v2:${sessionId}:${user.id}`)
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
