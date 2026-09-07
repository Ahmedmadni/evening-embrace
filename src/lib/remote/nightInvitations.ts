import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type NightInvitation = {
  invitationId: string;
  friendshipId: string;
  otherUserId: string;
  otherPublicId: string;
  otherDisplayName: string | null;
  otherAvatarUrl: string | null;
  direction: "incoming" | "outgoing";
  status: "pending";
  createdAt: string;
  expiresAt: string;
};

export type RemoteNightSessionV2 = {
  sessionId: string;
  friendshipId: string;
  invitationId: string;
  mySlot: "player1" | "player2";
  partnerUserId: string;
  partnerPublicId: string;
  partnerDisplayName: string | null;
  partnerAvatarUrl: string | null;
  status: "lobby" | "active";
  phase: string | null;
  currentGame: string | null;
  revision: number;
  createdAt: string;
};

type InvitationRpcRow = {
  invitation_id: string;
  friendship_id: string;
  other_user_id: string;
  other_public_id: string;
  other_display_name: string | null;
  other_avatar_url: string | null;
  direction: "incoming" | "outgoing";
  status: "pending";
  created_at: string;
  expires_at: string;
};

type SessionRpcRow = {
  session_id: string;
  friendship_id: string;
  invitation_id: string;
  my_slot: "player1" | "player2";
  partner_user_id: string;
  partner_public_id: string;
  partner_display_name: string | null;
  partner_avatar_url: string | null;
  status: "lobby" | "active";
  phase: string | null;
  current_game: string | null;
  revision: number;
  created_at: string;
};

function friendlyError(message?: string) {
  if (!message) return "حصلت مشكلة. جرّب تاني.";
  if (message.includes("player already in active night")) return "أحدكم عنده ليلة أونلاين شغالة بالفعل.";
  if (message.includes("accepted friendship not found")) return "الصديق مش متاح للعب دلوقتي.";
  if (message.includes("night invitation not available")) return "الدعوة دي انتهت أو مش متاحة.";
  return "حصلت مشكلة في دعوة السهرة. جرّب تاني.";
}

export type RemotePartnerPresence = "connecting" | "online" | "away";

export function useRemotePartnerPresence(
  sessionId: string | null,
  mySlot: "player1" | "player2" | null,
): RemotePartnerPresence {
  const { user, remoteAvailable } = useAuth();
  const [presence, setPresence] = useState<RemotePartnerPresence>("connecting");
  const supabase = useMemo(
    () => (remoteAvailable ? getSupabaseClient() : null),
    [remoteAvailable],
  );

  useEffect(() => {
    if (!supabase || !user || !sessionId || !mySlot) {
      setPresence("connecting");
      return;
    }

    let active = true;
    const partnerSlot = mySlot === "player1" ? "player2" : "player1";
    const channel = supabase.channel(`remote-night-presence:${sessionId}`, {
      config: {
        presence: {
          // The key deliberately contains only a session slot and random tab id.
          // It never publishes an auth UUID, profile, command, choice, or game state.
          key: `${mySlot}:${crypto.randomUUID()}`,
        },
      },
    });

    const syncPresence = () => {
      if (!active) return;
      const state = channel.presenceState();
      const partnerOnline = Object.values(state)
        .flat()
        .some((entry) => (
          typeof entry === "object" &&
          entry !== null &&
          (entry as Record<string, unknown>)["slot"] === partnerSlot
        ));
      setPresence(partnerOnline ? "online" : "away");
    };

    channel
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence)
      .subscribe(async (status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          await channel.track({ slot: mySlot });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setPresence("connecting");
        }
      });

    return () => {
      active = false;
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, [mySlot, sessionId, supabase, user]);

  return presence;
}

export function useRemoteNightInvitations() {
  const { user, remoteAvailable } = useAuth();
  const [invitations, setInvitations] = useState<NightInvitation[]>([]);
  const [session, setSession] = useState<RemoteNightSessionV2 | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(
    () => (remoteAvailable ? getSupabaseClient() : null),
    [remoteAvailable],
  );

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setInvitations([]);
      setSession(null);
      return;
    }

    setLoading(true);
    const [invitesResult, sessionResult] = await Promise.all([
      supabase.rpc("get_my_remote_night_invitations"),
      supabase.rpc("get_my_open_remote_night_session_v2").maybeSingle<SessionRpcRow>(),
    ]);

    if (invitesResult.error || sessionResult.error) {
      setError(friendlyError(invitesResult.error?.message ?? sessionResult.error?.message));
    } else {
      const rows = (invitesResult.data ?? []) as InvitationRpcRow[];
      setInvitations(
        rows.map((row) => ({
          invitationId: row.invitation_id,
          friendshipId: row.friendship_id,
          otherUserId: row.other_user_id,
          otherPublicId: row.other_public_id,
          otherDisplayName: row.other_display_name,
          otherAvatarUrl: row.other_avatar_url,
          direction: row.direction,
          status: row.status,
          createdAt: row.created_at,
          expiresAt: row.expires_at,
        })),
      );
      const row = sessionResult.data;
      setSession(
        row
          ? {
              sessionId: row.session_id,
              friendshipId: row.friendship_id,
              invitationId: row.invitation_id,
              mySlot: row.my_slot,
              partnerUserId: row.partner_user_id,
              partnerPublicId: row.partner_public_id,
              partnerDisplayName: row.partner_display_name,
              partnerAvatarUrl: row.partner_avatar_url,
              status: row.status,
              phase: row.phase,
              currentGame: row.current_game,
              revision: row.revision,
              createdAt: row.created_at,
            }
          : null,
      );
      setError(null);
    }
    setLoading(false);
  }, [supabase, user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`remote-night:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_night_invitations", filter: `inviter_id=eq.${user.id}` }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_night_invitations", filter: `invitee_id=eq.${user.id}` }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_night_sessions_v2", filter: `player1_id=eq.${user.id}` }, () => void refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_night_sessions_v2", filter: `player2_id=eq.${user.id}` }, () => void refresh())
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh, supabase, user]);

  const send = useCallback(async (friendshipId: string) => {
    if (!supabase) return { error: "سجّل دخولك الأول." };
    const { error: rpcError } = await supabase.rpc("send_remote_night_invitation", {
      p_friendship_id: friendshipId,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    await refresh();
    return { error: null };
  }, [refresh, supabase]);

  const respond = useCallback(async (invitationId: string, accept: boolean) => {
    if (!supabase) return { error: "سجّل دخولك الأول." };
    const { error: rpcError } = await supabase.rpc("respond_remote_night_invitation", {
      p_invitation_id: invitationId,
      p_accept: accept,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    await refresh();
    return { error: null };
  }, [refresh, supabase]);

  const cancelInvitation = useCallback(async (invitationId: string) => {
    if (!supabase) return { error: "سجّل دخولك الأول." };
    const { error: rpcError } = await supabase.rpc("cancel_remote_night_invitation", {
      p_invitation_id: invitationId,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    await refresh();
    return { error: null };
  }, [refresh, supabase]);

  const cancelSession = useCallback(async () => {
    if (!supabase || !session) return { error: "مفيش ليلة أونلاين شغالة." };
    const { error: rpcError } = await supabase.rpc("cancel_remote_night_session_v2", {
      p_session_id: session.sessionId,
    });
    if (rpcError) {
      const message = friendlyError(rpcError.message);
      setError(message);
      return { error: message };
    }
    await refresh();
    return { error: null };
  }, [refresh, session, supabase]);

  return { invitations, session, loading, error, refresh, send, respond, cancelInvitation, cancelSession };
}
