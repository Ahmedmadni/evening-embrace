import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { activePositionIds } from "@/lib/game/positionDeck";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  normalizeMidnightDraftItem,
  type MidnightDraftItem,
  type MidnightDraftSlot,
} from "@/lib/remote/remoteMidnightDraftV2";

export type SecretAuctionSlot = MidnightDraftSlot;
export type SecretAuctionItem = MidnightDraftItem;

export type SecretAuctionRuntime = {
  sessionId: string;
  sessionRevision: number;
  runtimeRevision: number;
  status: "active" | "completed";
  mySlot: SecretAuctionSlot;
  state: Record<string, unknown>;
};

export type SecretAuctionAssets = {
  sessionId: string;
  mySlot: SecretAuctionSlot;
  phase: string;
  roundIndex: number;
  myBidLocked: boolean;
  partnerBidLocked: boolean;
  bothBidsLocked: boolean;
};

type ActionResult = { runtime: SecretAuctionRuntime | null; error: string | null };

function normalizeRuntime(value: unknown): SecretAuctionRuntime | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  const status = raw["status"];
  if (raw["gameId"] !== "secret_auction") return null;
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

function normalizeAssets(value: unknown): SecretAuctionAssets | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const mySlot = raw["mySlot"];
  if (typeof raw["sessionId"] !== "string" || (mySlot !== "player1" && mySlot !== "player2")) return null;
  return {
    sessionId: raw["sessionId"],
    mySlot,
    phase: typeof raw["phase"] === "string" ? raw["phase"] : "bidding",
    roundIndex: typeof raw["roundIndex"] === "number" ? raw["roundIndex"] : 0,
    myBidLocked: raw["myBidLocked"] === true,
    partnerBidLocked: raw["partnerBidLocked"] === true,
    bothBidsLocked: raw["bothBidsLocked"] === true,
  };
}

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة في المزاد السري. جرّب تاني.";
  if (/stale (runtime|session) revision/i.test(message)) return "الحالة اتغيّرت على الجهاز التاني. جاري التحديث.";
  if (message.includes("bid already locked")) return "مزايدتك اتقفلت بالفعل في الجولة دي.";
  if (message.includes("bid exceeds available chips")) return "المزايدة أكبر من رصيد رقائقك الحالي.";
  if (message.includes("needs an eligible item") || message.includes("no mutual assets")) return "لا يوجد محتوى مشترك كافٍ لبدء المزاد.";
  if (message.includes("not jointly confirmed")) return "لازم الطرفان يؤكدوا اللعبة أولًا.";
  return "حصلت مشكلة في مزامنة المزاد. جرّب تاني.";
}

async function runtimeRpc(fn: string, args: Record<string, unknown>): Promise<ActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) return { runtime: null, error: "اللعب الأونلاين غير متاح حاليًا." };
  const { data, error } = await supabase.rpc(fn, args);
  return { runtime: error ? null : normalizeRuntime(data), error: error ? friendlyError(error.message) : null };
}

export function startRemoteSecretAuctionV2(sessionId: string, expectedSessionRevision: number) {
  return runtimeRpc("start_locked_remote_secret_auction_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
    p_active_position_ids: activePositionIds(),
  });
}

export function bidRemoteSecretAuctionV2(runtime: SecretAuctionRuntime, bid: number) {
  return runtimeRpc("remote_secret_auction_bid_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
    p_bid: bid,
  });
}

export function advanceRemoteSecretAuctionV2(runtime: SecretAuctionRuntime) {
  return runtimeRpc("remote_secret_auction_advance_v2", {
    p_session_id: runtime.sessionId,
    p_expected_runtime_revision: runtime.runtimeRevision,
  });
}

export async function endRemoteSecretAuctionV2(sessionId: string, expectedSessionRevision: number) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "اللعب الأونلاين غير متاح حاليًا." };
  const { error } = await supabase.rpc("end_remote_game_v2", {
    p_session_id: sessionId,
    p_expected_session_revision: expectedSessionRevision,
  });
  return { error: error ? friendlyError(error.message) : null };
}

export function normalizeSecretAuctionItem(value: unknown): SecretAuctionItem | null {
  return normalizeMidnightDraftItem(value);
}

export function useRemoteSecretAuctionV2(sessionId: string | null, sessionRevision?: number) {
  const { user, remoteAvailable } = useAuth();
  const [runtime, setRuntime] = useState<SecretAuctionRuntime | null>(null);
  const [assets, setAssets] = useState<SecretAuctionAssets | null>(null);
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
      supabase.rpc("get_remote_secret_auction_assets_v2", { p_session_id: sessionId }),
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
      .channel(`secret-auction-v2:${sessionId}:${user.id}`)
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
