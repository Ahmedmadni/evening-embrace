import { getSupabaseClient } from "@/lib/supabase/client";
import type { GameLevel, PreferenceChoice } from "@/lib/game/types";

export type RemotePreferencesStatus = {
  mySubmitted: boolean;
  partnerSubmitted: boolean;
  bothSubmitted: boolean;
  myLevel: GameLevel | null;
  effectiveLevel: GameLevel | null;
  mutualIds: string[];
};

function normalizeStatus(value: unknown): RemotePreferencesStatus {
  const raw = (value ?? {}) as Partial<RemotePreferencesStatus>;
  const level = (input: unknown): GameLevel | null =>
    input === "romantic" || input === "hot" || input === "after_hours" ? input : null;

  return {
    mySubmitted: raw.mySubmitted === true,
    partnerSubmitted: raw.partnerSubmitted === true,
    bothSubmitted: raw.bothSubmitted === true,
    myLevel: level(raw.myLevel),
    effectiveLevel: level(raw.effectiveLevel),
    mutualIds: Array.isArray(raw.mutualIds)
      ? raw.mutualIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

export async function getRemotePreferencesStatus(): Promise<{
  status: RemotePreferencesStatus | null;
  error: string | null;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "remote_error" };

  const { data, error } = await supabase.rpc("get_remote_preferences_status");
  if (error) return { status: null, error: error.message };
  return { status: normalizeStatus(data), error: null };
}

export async function submitRemotePreferences(
  level: GameLevel,
  answers: Record<string, PreferenceChoice>,
): Promise<{ status: RemotePreferencesStatus | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { status: null, error: "remote_error" };

  const { data, error } = await supabase.rpc("submit_remote_preferences", {
    p_level: level,
    p_answers: answers,
  });
  if (error) return { status: null, error: error.message };
  return { status: normalizeStatus(data), error: null };
}
