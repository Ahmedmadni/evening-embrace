import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type HeistPlayerSlot = "player1" | "player2";
export type HeistConsentAction = "change" | "soft_pass";

export type MidnightHeistRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: HeistPlayerSlot;
  currentTurn: HeistPlayerSlot | null;
  state: Record<string, unknown>;
};

export type MidnightHeistPrivateStatus = {
  stage: number;
  attempt: number;
  role: "guide" | "operative" | "complete";
  guideSlot: HeistPlayerSlot | null;
  operativeSlot: HeistPlayerSlot | null;
  inputKind: "choice" | "code";
  clue: { ar: string; en: string } | null;
  options: string[];
  canSubmit: boolean;
};

type ActionResult = { runtime: MidnightHeistRuntime | null; error: string | null };

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function normalizeRuntime(value: unknown): MidnightHeistRuntime | null {
  const raw = asObject(value);
  if (!raw || raw["gameId"] !== "midnight_heist") return null;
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

function normalizePrivateStatus(value: unknown): MidnightHeistPrivateStatus | null {
  const raw = asObject(value);
  const role = raw?.["role"];
  const inputKind = raw?.["inputKind"];
  if (!raw || (role !== "guide" && role !== "operative" && role !== "complete") || (inputKind !== "choice" && inputKind !== "code")) return null;
  const guideSlot = raw["guideSlot"];
  const operativeSlot = raw["operativeSlot"];
  const clueRaw = asObject(raw["clue"]);
  return {
    stage: typeof raw["stage"] === "number" ? raw["stage"] : 1,
    attempt: typeof raw["attempt"] === "number" ? raw["attempt"] : 1,
    role,
    guideSlot: guideSlot === "player1" || guideSlot === "player2" ? guideSlot : null,
    operativeSlot: operativeSlot === "player1" || operativeSlot === "player2" ? operativeSlot : null,
    inputKind,
    clue: clueRaw && typeof clueRaw["ar"] === "string" && typeof clueRaw["en"] === "string"
      ? { ar: clueRaw["ar"], en: clueRaw["en"] }
      : null,
    options: Array.isArray(raw["options"]) ? raw["options"].filter((item): item is string => typeof item === "string") : [],
    canSubmit: raw["canSubmit"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في Midnight Heist. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("only the operative can submit")) return "المنفّذ فقط يقدر يثبت الإجابة في المرحلة دي.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  if (message.includes("not active")) return "المهمة غير نشطة حاليًا.";
  return "حصلت مشكلة في مزامنة Midnight Heist. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteMidnightHeistV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_midnight_heist_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
}

export function submitRemoteMidnightHeistV2(runtime: MidnightHeistRuntime, answer: string) {
  return runtimeRpc("remote_midnight_heist_submit_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_answer: answer,
  });
}

export function consentRemoteMidnightHeistV2(runtime: MidnightHeistRuntime, outcome: HeistConsentAction) {
  return runtimeRpc("remote_midnight_heist_consent_action_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_outcome: outcome,
  });
}

export async function endRemoteMidnightHeistV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function useRemoteMidnightHeistV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<MidnightHeistRuntime | null>(null);
  const [privateStatus, setPrivateStatus] = useState<MidnightHeistPrivateStatus | null>(null);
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
      supabase.rpc("get_remote_midnight_heist_private_status_v2", { p_session_id: sessionId }),
    ]);
    if (runtimeResult.error || statusResult.error) {
      setError(friendlyError(runtimeResult.error?.message ?? statusResult.error?.message));
    } else {
      setRuntime(normalizeRuntime(runtimeResult.data));
      setPrivateStatus(normalizePrivateStatus(statusResult.data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => { void refresh(); }, [refresh, sessionRevision]);
  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase.channel(`midnight-heist-v2:${sessionId}:${user.id}`)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "remote_night_game_runtime_v2",
        filter: `session_id=eq.${sessionId}`,
      }, () => void refresh())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [refresh, sessionId, supabase, user]);

  return { runtime, privateStatus, loading, error, refresh };
}
