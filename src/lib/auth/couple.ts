import { useCallback, useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth/auth";

export type CoupleState = {
  coupleId: string;
  playerSlot: "player1" | "player2";
  partnerId: string | null;
  pendingInviteCode: string | null;
  pendingInviteExpiresAt: string | null;
};

export type PartnerProfile = {
  displayName: string | null;
  avatarUrl: string | null;
};

type MyCoupleRow = {
  couple_id: string | null;
  player_slot: "player1" | "player2";
  partner_id: string | null;
  pending_invite_code: string | null;
  pending_invite_expires_at: string | null;
};

type CoupleSummaryRow = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  player_slot: "player1" | "player2";
};

/** Couple/invitation state for the current user. Separate from game/auth state on purpose. */
export function useCouple() {
  const { user, remoteAvailable } = useAuth();
  const supabase = getSupabaseClient();
  const [loading, setLoading] = useState(true);
  const [couple, setCouple] = useState<CoupleState | null>(null);
  const [partner, setPartner] = useState<PartnerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setCouple(null);
      setPartner(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: rpcError } = await supabase
      .rpc("get_my_couple")
      .maybeSingle<MyCoupleRow>();
    if (rpcError || !data || !data.couple_id) {
      setCouple(null);
      setPartner(null);
      setLoading(false);
      return;
    }
    const next: CoupleState = {
      coupleId: data.couple_id,
      playerSlot: data.player_slot,
      partnerId: data.partner_id,
      pendingInviteCode: data.pending_invite_code,
      pendingInviteExpiresAt: data.pending_invite_expires_at,
    };
    setCouple(next);

    if (next.partnerId) {
      const { data: summary } = await supabase.rpc("get_couple_summary", {
        target_couple_id: next.coupleId,
      });
      const rows = (summary ?? []) as CoupleSummaryRow[];
      const row = rows.find((r) => r.user_id === next.partnerId);
      setPartner(row ? { displayName: row.display_name, avatarUrl: row.avatar_url } : null);
    } else {
      setPartner(null);
    }
    setLoading(false);
  }, [supabase, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createCouple = useCallback(async () => {
    if (!supabase) return { error: "auth_error" as const };
    setError(null);
    const { error: rpcError } = await supabase.rpc("create_couple");
    if (rpcError) {
      setError(rpcError.message);
      return { error: "auth_error" as const };
    }
    await refresh();
    return { error: null };
  }, [supabase, refresh]);

  const createInvitation = useCallback(async () => {
    if (!supabase) return { error: "auth_error" as const };
    setError(null);
    const { error: rpcError } = await supabase.rpc("create_couple_invitation");
    if (rpcError) {
      setError(rpcError.message);
      return { error: "auth_error" as const };
    }
    await refresh();
    return { error: null };
  }, [supabase, refresh]);

  return {
    loading,
    couple,
    partner,
    error,
    remoteAvailable,
    createCouple,
    createInvitation,
    refresh,
  };
}

export async function acceptCoupleInvitation(code: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "auth_error" as const };
  const { error } = await supabase.rpc("accept_couple_invitation", { code });
  if (error) return { error: "auth_error" as const };
  return { error: null };
}
