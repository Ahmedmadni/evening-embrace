import { getSupabaseClient } from "@/lib/supabase/client";
import type { RemoteGameRuntimeV2, RemoteRuntimeSlot } from "@/lib/remote/gameRuntimeV2";

export type SecretChoiceStatusV2 = {
  choiceKey: string;
  gameId: string;
  myLocked: boolean;
  partnerLocked: boolean;
  bothLocked: boolean;
  revealed: boolean;
};

export type SecretChoiceRevealV2<T = unknown> = {
  choiceKey: string;
  gameId: string;
  player1: T;
  player2: T;
  revealed: true;
};

export type ResumeSecretChoiceV2 = Omit<SecretChoiceStatusV2, "gameId">;

export type RemoteGameResumeV2 = {
  runtime: RemoteGameRuntimeV2 | null;
  secretChoices: ResumeSecretChoiceV2[];
  serverTime: string;
};

export type GameOutcomeV2 =
  | {
      type: "competitive";
      winnerSlot: RemoteRuntimeSlot | "tie" | null;
      scoreP1?: number;
      scoreP2?: number;
      reason?: string;
    }
  | {
      type: "shared";
      winnerSlot?: null;
      reason?: string;
    }
  | {
      type: "none";
      winnerSlot?: null;
      reason?: string;
    };

export type PassThePhoneStage = "cover" | "private_action" | "handoff" | "reveal";

export type PassThePhoneStep = {
  stage: PassThePhoneStage;
  slot: RemoteRuntimeSlot | null;
};

export function otherRuntimeSlot(slot: RemoteRuntimeSlot): RemoteRuntimeSlot {
  return slot === "player1" ? "player2" : "player1";
}

export function buildPassThePhoneSequence(
  firstSlot: RemoteRuntimeSlot = "player1",
): PassThePhoneStep[] {
  const secondSlot = otherRuntimeSlot(firstSlot);
  return [
    { stage: "cover", slot: firstSlot },
    { stage: "private_action", slot: firstSlot },
    { stage: "handoff", slot: secondSlot },
    { stage: "private_action", slot: secondSlot },
    { stage: "reveal", slot: null },
  ];
}

export function secretChoicePhase(status: Pick<SecretChoiceStatusV2, "myLocked" | "partnerLocked" | "revealed">) {
  if (status.revealed) return "revealed" as const;
  if (status.myLocked && status.partnerLocked) return "both_locked" as const;
  if (status.myLocked) return "waiting_partner" as const;
  if (status.partnerLocked) return "your_choice" as const;
  return "choosing" as const;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function parseStatus(value: unknown): SecretChoiceStatusV2 | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const choiceKey = raw["choiceKey"];
  const gameId = raw["gameId"];
  if (typeof choiceKey !== "string" || typeof gameId !== "string") return null;
  return {
    choiceKey,
    gameId,
    myLocked: raw["myLocked"] === true,
    partnerLocked: raw["partnerLocked"] === true,
    bothLocked: raw["bothLocked"] === true,
    revealed: raw["revealed"] === true,
  };
}

function parseReveal<T>(value: unknown): SecretChoiceRevealV2<T> | null {
  const raw = asRecord(value);
  if (!raw || raw["revealed"] !== true) return null;
  if (typeof raw["choiceKey"] !== "string" || typeof raw["gameId"] !== "string") return null;
  return {
    choiceKey: raw["choiceKey"],
    gameId: raw["gameId"],
    player1: raw["player1"] as T,
    player2: raw["player2"] as T,
    revealed: true,
  };
}

function parseRuntime(value: unknown): RemoteGameRuntimeV2 | null {
  const raw = asRecord(value);
  if (!raw) return null;
  const mySlot = raw["mySlot"];
  const currentTurn = raw["currentTurn"];
  const status = raw["status"];
  if (
    typeof raw["sessionId"] !== "string" ||
    typeof raw["gameId"] !== "string" ||
    (mySlot !== "player1" && mySlot !== "player2") ||
    (status !== "active" && status !== "completed")
  ) return null;
  return {
    sessionId: raw["sessionId"],
    sessionRevision: typeof raw["sessionRevision"] === "number" ? raw["sessionRevision"] : 0,
    gameId: raw["gameId"] as RemoteGameRuntimeV2["gameId"],
    status,
    currentTurn: currentTurn === "player1" || currentTurn === "player2" ? currentTurn : null,
    mySlot,
    runtimeRevision: typeof raw["runtimeRevision"] === "number" ? raw["runtimeRevision"] : 0,
    state: asRecord(raw["state"]) ?? {},
    startedAt: typeof raw["startedAt"] === "string" ? raw["startedAt"] : new Date().toISOString(),
    completedAt: typeof raw["completedAt"] === "string" ? raw["completedAt"] : null,
  };
}

export async function getSecretChoiceStatusV2(
  sessionId: string,
  choiceKey: string,
): Promise<SecretChoiceStatusV2> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Remote play unavailable");
  const { data, error } = await supabase.rpc("remote_game_secret_choice_status_v2", {
    p_session_id: sessionId,
    p_choice_key: choiceKey,
  });
  if (error) throw error;
  const parsed = parseStatus(data);
  if (!parsed) throw new Error("Invalid secret choice status");
  return parsed;
}

export async function submitSecretChoiceV2<T>(
  runtime: RemoteGameRuntimeV2,
  choiceKey: string,
  payload: T,
): Promise<SecretChoiceStatusV2> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Remote play unavailable");
  const { data, error } = await supabase.rpc("remote_game_secret_choice_submit_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_choice_key: choiceKey,
    p_payload: payload,
  });
  if (error) throw error;
  const parsed = parseStatus(data);
  if (!parsed) throw new Error("Invalid secret choice status");
  return parsed;
}

export async function revealSecretChoiceV2<T>(
  runtime: RemoteGameRuntimeV2,
  choiceKey: string,
): Promise<SecretChoiceRevealV2<T>> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Remote play unavailable");
  const { data, error } = await supabase.rpc("remote_game_secret_choice_reveal_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_choice_key: choiceKey,
  });
  if (error) throw error;
  const parsed = parseReveal<T>(data);
  if (!parsed) throw new Error("Invalid secret choice reveal");
  return parsed;
}

export async function getRemoteGameResumeV2(sessionId: string): Promise<RemoteGameResumeV2> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Remote play unavailable");
  const { data, error } = await supabase.rpc("get_remote_game_resume_v2", {
    p_session_id: sessionId,
  });
  if (error) throw error;

  const raw = asRecord(data);
  if (!raw) throw new Error("Invalid resume snapshot");
  const secretChoices = Array.isArray(raw["secretChoices"])
    ? raw["secretChoices"].map((entry) => {
        const item = asRecord(entry);
        if (!item || typeof item["choiceKey"] !== "string") return null;
        return {
          choiceKey: item["choiceKey"],
          myLocked: item["myLocked"] === true,
          partnerLocked: item["partnerLocked"] === true,
          bothLocked: item["bothLocked"] === true,
          revealed: item["revealed"] === true,
        } satisfies ResumeSecretChoiceV2;
      }).filter((item): item is ResumeSecretChoiceV2 => item !== null)
    : [];

  return {
    runtime: parseRuntime(raw["runtime"]),
    secretChoices,
    serverTime: typeof raw["serverTime"] === "string" ? raw["serverTime"] : new Date().toISOString(),
  };
}
