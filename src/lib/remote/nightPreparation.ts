import { useCallback, useEffect, useMemo, useState } from "react";
import type { GameLevel, PreferenceChoice } from "@/lib/game/types";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type NightPreparationStatus = {
  sessionId: string;
  phase: string;
  mySlot: "player1" | "player2";
  mySubmitted: boolean;
  partnerSubmitted: boolean;
  bothSubmitted: boolean;
  myLevel: GameLevel | null;
  myAnswers: Record<string, PreferenceChoice>;
  effectiveLevel: GameLevel | null;
  mutualIds: string[];
  myGuidanceAcknowledged: boolean;
  partnerGuidanceAcknowledged: boolean;
  bothGuidanceAcknowledged: boolean;
  myReady: boolean;
  partnerReady: boolean;
  bothReady: boolean;
};

function isLevel(value: unknown): value is GameLevel {
  return value === "romantic" || value === "hot" || value === "after_hours";
}

function isChoice(value: unknown): value is PreferenceChoice {
  return value === "want" || value === "maybe" || value === "not_tonight";
}

function normalizeStatus(value: unknown): NightPreparationStatus | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const sessionId = raw["sessionId"];
  const mySlot = raw["mySlot"];
  if (typeof sessionId !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;

  const answersRaw = raw["myAnswers"];
  const myAnswers: Record<string, PreferenceChoice> = {};
  if (answersRaw && typeof answersRaw === "object" && !Array.isArray(answersRaw)) {
    for (const [key, choice] of Object.entries(answersRaw as Record<string, unknown>)) {
      if (isChoice(choice)) myAnswers[key] = choice;
    }
  }

  const mutualRaw = raw["mutualIds"];
  const mutualIds = Array.isArray(mutualRaw)
    ? mutualRaw.filter((item): item is string => typeof item === "string")
    : [];

  return {
    sessionId,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "preferences_preparation",
    mySlot,
    mySubmitted: raw["mySubmitted"] === true,
    partnerSubmitted: raw["partnerSubmitted"] === true,
    bothSubmitted: raw["bothSubmitted"] === true,
    myLevel: isLevel(raw["myLevel"]) ? raw["myLevel"] : null,
    myAnswers,
    effectiveLevel: isLevel(raw["effectiveLevel"]) ? raw["effectiveLevel"] : null,
    mutualIds,
    myGuidanceAcknowledged: raw["myGuidanceAcknowledged"] === true,
    partnerGuidanceAcknowledged: raw["partnerGuidanceAcknowledged"] === true,
    bothGuidanceAcknowledged: raw["bothGuidanceAcknowledged"] === true,
    myReady: raw["myReady"] === true,
    partnerReady: raw["partnerReady"] === true,
    bothReady: raw["bothReady"] === true,
  };
}

function friendlyError(message?: string): string {
  if (!message) return "حصلت مشكلة. جرّب تاني.";
  if (message.includes("all eligible preferences must be answered")) return "جاوب على كل اختيارات المستوى قبل الحفظ.";
  if (message.includes("invalid preference answer")) return "في اختيار غير صالح. راجع إجاباتك.";
  if (message.includes("both preferences are required")) return "استنوا لحد ما الطرفين يخلصوا اختياراتهم.";
  if (message.includes("pre-night preparation is incomplete")) return "لازم الطرفين يراجعوا إرشادات السهرة الأول.";
  if (message.includes("night preparation is closed")) return "تجهيز السهرة اتقفل بعد بدء اللعبة.";
  if (message.includes("remote night not available")) return "الليلة الأونلاين مش متاحة حاليًا.";
  return "حصلت مشكلة في تجهيز السهرة. جرّب تاني.";
}

export function useRemoteNightPreparation(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [status, setStatus] = useState<NightPreparationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(
    () => (remoteAvailable ? getSupabaseClient() : null),
    [remoteAvailable],
  );

  const refresh = useCallback(async () => {
    if (!supabase || !user || !sessionId) {
      setStatus(null);
      return;
    }

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("get_remote_night_preparation_v2", {
      p_session_id: sessionId,
    });
    if (rpcError) {
      setError(friendlyError(rpcError.message));
    } else {
      setStatus(normalizeStatus(data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => {
    void refresh();
  }, [refresh, sessionRevision]);

  useEffect(() => {
    if (!supabase || !user || !sessionId) return;
    const channel = supabase
      .channel(`night-preparation:${sessionId}:${user.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "remote_night_sessions_v2", filter: `id=eq.${sessionId}` },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh, sessionId, supabase, user]);

  const submitPreferences = useCallback(async (
    level: GameLevel,
    answers: Record<string, PreferenceChoice>,
  ) => {
    if (!supabase || !sessionId) return { error: "مفيش ليلة أونلاين شغالة." };
    const { data, error: rpcError } = await supabase.rpc("submit_remote_night_preferences_v2", {
      p_session_id: sessionId,
      p_level: level,
      p_answers: answers,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setStatus(normalizeStatus(data));
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  const acknowledgeGuidance = useCallback(async (acknowledged: boolean) => {
    if (!supabase || !sessionId) return { error: "مفيش ليلة أونلاين شغالة." };
    const { data, error: rpcError } = await supabase.rpc("ack_remote_night_guidance_v2", {
      p_session_id: sessionId,
      p_acknowledged: acknowledged,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setStatus(normalizeStatus(data));
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  const setReady = useCallback(async (ready: boolean) => {
    if (!supabase || !sessionId) return { error: "مفيش ليلة أونلاين شغالة." };
    const { data, error: rpcError } = await supabase.rpc("set_remote_night_ready_v2", {
      p_session_id: sessionId,
      p_ready: ready,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setStatus(normalizeStatus(data));
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  return {
    status,
    loading,
    error,
    refresh,
    submitPreferences,
    acknowledgeGuidance,
    setReady,
  };
}
