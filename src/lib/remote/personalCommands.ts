import { useCallback, useEffect, useMemo, useState } from "react";
import type { CommandIntensity } from "@/lib/game/commandDeck";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type PersonalCommandCard = {
  id: string;
  text: string;
  intensity: CommandIntensity;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NightCommandSnapshot = {
  id: string;
  sourceCardId: string | null;
  text: string;
  intensity: CommandIntensity;
  selectionOrder: number;
};

export type NightCommandPrep = {
  sessionId: string;
  phase: string;
  mySlot: "player1" | "player2";
  myReady: boolean;
  partnerReady: boolean;
  myCount: number;
  partnerCount: number;
  bothReady: boolean;
  myCommands: NightCommandSnapshot[];
};

export type CustomNightCommand = {
  text: string;
  intensity: CommandIntensity;
  save: boolean;
};

type LibraryRow = {
  id: string;
  text: string;
  intensity: CommandIntensity;
  active: boolean;
  created_at: string;
  updated_at: string;
};

type PrepRaw = {
  sessionId?: unknown;
  phase?: unknown;
  mySlot?: unknown;
  myReady?: unknown;
  partnerReady?: unknown;
  myCount?: unknown;
  partnerCount?: unknown;
  bothReady?: unknown;
  myCommands?: unknown;
};

type CommandRaw = {
  id?: unknown;
  sourceCardId?: unknown;
  text?: unknown;
  intensity?: unknown;
  selectionOrder?: unknown;
};

function normalizeLibrary(rows: LibraryRow[] | null): PersonalCommandCard[] {
  return (rows ?? []).map((row) => ({
    id: row.id,
    text: row.text,
    intensity: row.intensity,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

function normalizePrep(value: unknown): NightCommandPrep | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as PrepRaw;
  if (
    typeof raw.sessionId !== "string" ||
    (raw.mySlot !== "player1" && raw.mySlot !== "player2")
  ) {
    return null;
  }

  const commands: NightCommandSnapshot[] = Array.isArray(raw.myCommands)
    ? raw.myCommands
        .filter((item): item is CommandRaw => Boolean(item) && typeof item === "object")
        .map((item): NightCommandSnapshot => {
          const intensity: CommandIntensity =
            item.intensity === "bold" || item.intensity === "very_bold"
              ? item.intensity
              : "romantic";
          return {
            id: String(item.id ?? ""),
            sourceCardId: typeof item.sourceCardId === "string" ? item.sourceCardId : null,
            text: String(item.text ?? ""),
            intensity,
            selectionOrder: typeof item.selectionOrder === "number" ? item.selectionOrder : 0,
          };
        })
        .filter((item) => Boolean(item.id && item.text))
    : [];

  return {
    sessionId: raw.sessionId,
    phase: typeof raw.phase === "string" ? raw.phase : "command_preparation",
    mySlot: raw.mySlot,
    myReady: raw.myReady === true,
    partnerReady: raw.partnerReady === true,
    myCount: typeof raw.myCount === "number" ? raw.myCount : commands.length,
    partnerCount: typeof raw.partnerCount === "number" ? raw.partnerCount : 0,
    bothReady: raw.bothReady === true,
    myCommands: commands,
  };
}

function friendlyError(message?: string): string {
  if (!message) return "حصلت مشكلة. جرّب تاني.";
  if (message.includes("add at least one command")) return "اختار أو أضف حكم واحد على الأقل قبل ما تقول إنك جاهز.";
  if (message.includes("too many commands")) return "الحد الأقصى 20 حكم لكل شخص في السهرة.";
  if (message.includes("saved command not available")) return "في حكم محفوظ اتغير أو مبقاش متاح. حدّث اختياراتك.";
  if (message.includes("command preparation is closed")) return "مرحلة تجهيز الأحكام اتقفلت للسهرة دي.";
  if (message.includes("remote night not available")) return "الليلة الأونلاين مش متاحة حاليًا.";
  if (message.includes("invalid command text")) return "الحكم لازم يكون من 1 إلى 240 حرف.";
  return "حصلت مشكلة في حفظ الأحكام. جرّب تاني.";
}

export function usePersonalCommands(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [library, setLibrary] = useState<PersonalCommandCard[]>([]);
  const [prep, setPrep] = useState<NightCommandPrep | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(
    () => (remoteAvailable ? getSupabaseClient() : null),
    [remoteAvailable],
  );

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setLibrary([]);
      setPrep(null);
      return;
    }

    setLoading(true);
    const libraryPromise = supabase.rpc("get_my_user_command_cards");
    const prepPromise = sessionId
      ? supabase.rpc("get_remote_night_command_prep", { p_session_id: sessionId })
      : Promise.resolve({ data: null, error: null });
    const [libraryResult, prepResult] = await Promise.all([libraryPromise, prepPromise]);

    if (libraryResult.error || prepResult.error) {
      setError(friendlyError(libraryResult.error?.message ?? prepResult.error?.message));
    } else {
      setLibrary(normalizeLibrary((libraryResult.data ?? []) as LibraryRow[]));
      setPrep(normalizePrep(prepResult.data));
      setError(null);
    }
    setLoading(false);
  }, [sessionId, supabase, user]);

  useEffect(() => {
    void refresh();
  }, [refresh, sessionRevision]);

  const saveLibraryCard = useCallback(async (input: {
    id?: string;
    text: string;
    intensity: CommandIntensity;
    active?: boolean;
  }) => {
    if (!supabase) return { error: "سجّل دخولك الأول." };
    const { error: rpcError } = await supabase.rpc("save_user_command_card", {
      p_id: input.id ?? null,
      p_text: input.text,
      p_intensity: input.intensity,
      p_active: input.active ?? true,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    await refresh();
    return { error: null };
  }, [refresh, supabase]);

  const deleteLibraryCard = useCallback(async (id: string) => {
    if (!supabase) return { error: "سجّل دخولك الأول." };
    const { error: rpcError } = await supabase.rpc("delete_user_command_card", { p_id: id });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    await refresh();
    return { error: null };
  }, [refresh, supabase]);

  const saveSelection = useCallback(async (savedCardIds: string[], customCards: CustomNightCommand[]) => {
    if (!supabase || !sessionId) return { error: "مفيش ليلة أونلاين شغالة." };
    const { data, error: rpcError } = await supabase.rpc("set_remote_night_command_selection", {
      p_session_id: sessionId,
      p_saved_card_ids: savedCardIds,
      p_custom_cards: customCards,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setPrep(normalizePrep(data));
    const { data: libraryData } = await supabase.rpc("get_my_user_command_cards");
    setLibrary(normalizeLibrary((libraryData ?? []) as LibraryRow[]));
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  const setReady = useCallback(async (ready: boolean) => {
    if (!supabase || !sessionId) return { error: "مفيش ليلة أونلاين شغالة." };
    const { data, error: rpcError } = await supabase.rpc("set_remote_night_commands_ready", {
      p_session_id: sessionId,
      p_ready: ready,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    setPrep(normalizePrep(data));
    setError(null);
    return { error: null };
  }, [sessionId, supabase]);

  return {
    library,
    prep,
    loading,
    error,
    refresh,
    saveLibraryCard,
    deleteLibraryCard,
    saveSelection,
    setReady,
  };
}
