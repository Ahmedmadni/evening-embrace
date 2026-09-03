import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/auth";
import { getSupabaseClient } from "@/lib/supabase/client";

export type FriendshipStatus = "pending" | "accepted" | "rejected" | "blocked";

export type FriendConnection = {
  friendshipId: string;
  otherUserId: string;
  publicId: string;
  displayName: string | null;
  avatarUrl: string | null;
  status: FriendshipStatus;
  direction: "incoming" | "outgoing";
  blockedByMe: boolean;
  createdAt: string;
};

type RpcFriendRow = {
  friendship_id: string;
  other_user_id: string;
  other_public_id: string;
  other_display_name: string | null;
  other_avatar_url: string | null;
  status: FriendshipStatus;
  direction: "incoming" | "outgoing";
  blocked_by_me: boolean;
  created_at: string;
};

function normalize(rows: RpcFriendRow[] | null): FriendConnection[] {
  return (rows ?? []).map((row) => ({
    friendshipId: row.friendship_id,
    otherUserId: row.other_user_id,
    publicId: row.other_public_id,
    displayName: row.other_display_name,
    avatarUrl: row.other_avatar_url,
    status: row.status,
    direction: row.direction,
    blockedByMe: row.blocked_by_me,
    createdAt: row.created_at,
  }));
}

function friendlyError(message?: string): string {
  if (!message) return "حصلت مشكلة. جرّب تاني.";
  if (message.includes("player not found")) return "ملقيناش لاعب بالـ ID ده.";
  if (message.includes("cannot add yourself")) return "ده الـ ID بتاعك أنت.";
  if (message.includes("already pending")) return "طلب الصداقة موجود بالفعل.";
  if (message.includes("unavailable")) return "مش متاح إرسال طلب للحساب ده حاليًا.";
  return "حصلت مشكلة. جرّب تاني.";
}

export function useFriends() {
  const { user, remoteAvailable } = useAuth();
  const [items, setItems] = useState<FriendConnection[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(
    () => (remoteAvailable ? getSupabaseClient() : null),
    [remoteAvailable],
  );

  const refresh = useCallback(async () => {
    if (!supabase || !user) {
      setItems([]);
      return;
    }

    setLoading(true);
    const { data, error: rpcError } = await supabase.rpc("get_my_friendships");
    if (rpcError) {
      setError(friendlyError(rpcError.message));
    } else {
      setItems(normalize((data ?? []) as RpcFriendRow[]));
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
      .channel(`friends:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friendships",
          filter: `requester_id=eq.${user.id}`,
        },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "friendships",
          filter: `addressee_id=eq.${user.id}`,
        },
        () => void refresh(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [refresh, supabase, user]);

  const rpcAction = useCallback(
    async (fn: string, args: Record<string, unknown>) => {
      if (!supabase || !user) return { error: "سجّل دخولك الأول." };
      setError(null);
      const { error: rpcError } = await supabase.rpc(fn, args);
      if (rpcError) {
        const message = friendlyError(rpcError.message);
        setError(message);
        return { error: message };
      }
      await refresh();
      return { error: null };
    },
    [refresh, supabase, user],
  );

  const sendRequest = useCallback(
    (publicId: string) =>
      rpcAction("send_friend_request", { p_public_id: publicId.trim().toUpperCase() }),
    [rpcAction],
  );

  const accept = useCallback(
    (friendshipId: string) =>
      rpcAction("accept_friend_request", { p_friendship_id: friendshipId }),
    [rpcAction],
  );

  const reject = useCallback(
    (friendshipId: string) =>
      rpcAction("reject_friend_request", { p_friendship_id: friendshipId }),
    [rpcAction],
  );

  const remove = useCallback(
    (friendshipId: string) => rpcAction("remove_friend", { p_friendship_id: friendshipId }),
    [rpcAction],
  );

  const block = useCallback(
    (friendshipId: string) => rpcAction("block_friend", { p_friendship_id: friendshipId }),
    [rpcAction],
  );

  const unblock = useCallback(
    (friendshipId: string) => rpcAction("unblock_friend", { p_friendship_id: friendshipId }),
    [rpcAction],
  );

  return {
    items,
    loading,
    error,
    refresh,
    sendRequest,
    accept,
    reject,
    remove,
    block,
    unblock,
  };
}
