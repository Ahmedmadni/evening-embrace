import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type VaultPlayerSlot = "player1" | "player2";
export type VaultKeyChoice = "bronze" | "silver" | "gold";
export type VaultConsentAction = "change" | "soft_pass";
export type VaultHint = { index: number; digit: number };

export type VaultRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: VaultPlayerSlot;
  currentTurn: VaultPlayerSlot | null;
  state: Record<string, unknown>;
};

export type VaultPrivateStatus = {
  lock: "sequence" | "dice" | "key" | "complete";
  attempt: number;
  choiceKey: string;
  hint: VaultHint[];
  myLocked: boolean;
  partnerLocked: boolean;
  bothLocked: boolean;
};

type ActionResult = { runtime: VaultRuntime | null; error: string | null };

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function normalizeRuntime(value: unknown): VaultRuntime | null {
  const raw = asObject(value);
  if (!raw || raw["gameId"] !== "the_vault") return null;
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

function normalizeStatus(value: unknown): VaultPrivateStatus | null {
  const raw = asObject(value);
  const lock = raw?.["lock"];
  if (!raw || (lock !== "sequence" && lock !== "dice" && lock !== "key" && lock !== "complete")) return null;
  const hint = Array.isArray(raw["hint"])
    ? raw["hint"].map(asObject).filter((item): item is Record<string, unknown> => item !== null).flatMap((item) => {
      const index = item["index"];
      const digit = item["digit"];
      return typeof index === "number" && typeof digit === "number" ? [{ index, digit }] : [];
    })
    : [];
  return {
    lock,
    attempt: typeof raw["attempt"] === "number" ? raw["attempt"] : 1,
    choiceKey: typeof raw["choiceKey"] === "string" ? raw["choiceKey"] : "",
    hint,
    myLocked: raw["myLocked"] === true,
    partnerLocked: raw["partnerLocked"] === true,
    bothLocked: raw["bothLocked"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في The Vault. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("already locked")) return "إجابتك اتقفلت بالفعل في المحاولة دي.";
  if (message.includes("already rolled")) return "رميتك اتحسبت بالفعل في المحاولة دي.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  if (message.includes("not active")) return "اللعبة غير نشطة حاليًا.";
  return "حصلت مشكلة في مزامنة The Vault. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteVaultV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_vault_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
}

export async function submitRemoteVaultCodeV2(runtime: VaultRuntime, code: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc("remote_vault_submit_code_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_code: code,
  });
  return { status: error ? null : normalizeStatus(data), error: error ? friendlyError(error.message) : null };
}

export function rollRemoteVaultDieV2(runtime: VaultRuntime) {
  return runtimeRpc("remote_vault_roll_die_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function chooseRemoteVaultKeyV2(runtime: VaultRuntime, key: VaultKeyChoice) {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc("remote_vault_choose_key_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_key: key,
  });
  return { status: error ? null : normalizeStatus(data), error: error ? friendlyError(error.message) : null };
}

export function consentRemoteVaultV2(runtime: VaultRuntime, outcome: VaultConsentAction) {
  return runtimeRpc("remote_vault_consent_action_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_outcome: outcome,
  });
}

export async function endRemoteVaultV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteVaultV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<VaultRuntime | null>(null);
  const [privateStatus, setPrivateStatus] = useState<VaultPrivateStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supabase = useMemo(() => remoteAvailable ? getSupabaseClient() : null, [remoteAvailable]);

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setRuntime(null); setPrivateStatus(null); return;
    }
    setLoading(true);
    const [runtimeResult, statusResult] = await Promise.all([
      supabase.rpc("get_remote_game_runtime_v2", { p_session_id: sessionId }),
      supabase.rpc("get_remote_vault_private_status_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || statusResult.error) {
      setError(friendlyError(runtimeResult.error?.message ?? statusResult.error?.message));
    } else {
      setRuntime(normalizeRuntime(runtimeResult.data));
      setPrivateStatus(normalizeStatus(statusResult.data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);
  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase.channel(`vault-v2:${sessionId}:${user.id}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "remote_night_game_runtime_v2",
        filter: `session_id=eq.${sessionId}`,
      }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  return { runtime, privateStatus, loading, error, refresh };
}
