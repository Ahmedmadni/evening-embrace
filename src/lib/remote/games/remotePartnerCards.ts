import { getSupabaseClient } from "@/lib/supabase/client";
import type { CommandIntensity, CommandSourceFilter } from "@/lib/game/commandDeck";
import type { PlayerSlot } from "@/lib/game/types";
import type { RemoteGameSession } from "@/lib/remote/remoteSession";

export type RemotePartnerCard = {
  id: string;
  couple_id: string;
  owner_user_id: string;
  owner_slot: PlayerSlot;
  text: string;
  intensity: CommandIntensity;
  active: boolean;
  include_in_random: boolean;
  created_at: string;
  updated_at: string;
};

export type RemotePartnerCardLayout = "fan" | "grid" | "row" | "stack";
export type RemotePartnerCardStatus = "choosing" | "ready" | "executing" | "completed";
export type RemotePartnerCardOutcome = "done" | "skip";

export type RemotePartnerCardExecution = {
  cardId: string;
  outcome: RemotePartnerCardOutcome;
  favorite: boolean;
  repeat: boolean;
  completedAt: string;
};

export type RemotePartnerCardState = {
  version: 1;
  game: "partner_cards";
  nightId: string;
  status: RemotePartnerCardStatus;
  targetCount: number;
  turn: PlayerSlot;
  layout: RemotePartnerCardLayout;
  source: CommandSourceFilter;
  offeredIds: string[];
  candidateIds: string[];
  selectedIds: string[];
  executionIndex: number;
  executions: RemotePartnerCardExecution[];
};

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export function parseRemotePartnerCardState(
  session: RemoteGameSession | null,
): RemotePartnerCardState | null {
  if (!session || session.current_game !== "partner_cards") return null;
  const raw = session.state as Partial<RemotePartnerCardState>;
  if (
    raw.game !== "partner_cards" ||
    typeof raw.nightId !== "string" ||
    !["choosing", "ready", "executing", "completed"].includes(raw.status ?? "")
  ) {
    return null;
  }
  return {
    version: 1,
    game: "partner_cards",
    nightId: raw.nightId,
    status: raw.status as RemotePartnerCardStatus,
    targetCount: typeof raw.targetCount === "number" ? raw.targetCount : 3,
    turn: raw.turn === "player2" ? "player2" : "player1",
    layout:
      raw.layout === "grid" || raw.layout === "row" || raw.layout === "stack" ? raw.layout : "fan",
    source: raw.source === "mine" || raw.source === "partner" ? raw.source : "all",
    offeredIds: strings(raw.offeredIds),
    candidateIds: strings(raw.candidateIds),
    selectedIds: strings(raw.selectedIds),
    executionIndex: typeof raw.executionIndex === "number" ? raw.executionIndex : 0,
    executions: Array.isArray(raw.executions)
      ? raw.executions.filter(
          (item): item is RemotePartnerCardExecution =>
            !!item &&
            typeof item === "object" &&
            typeof (item as RemotePartnerCardExecution).cardId === "string",
        )
      : [],
  };
}

export async function listRemotePartnerCards(): Promise<{
  cards: RemotePartnerCard[];
  error: string | null;
}> {
  const supabase = getSupabaseClient();
  if (!supabase) return { cards: [], error: "remote_error" };
  const { data, error } = await supabase
    .from("remote_partner_cards")
    .select("id,couple_id,owner_user_id,owner_slot,text,intensity,active,include_in_random,created_at,updated_at")
    .order("created_at", { ascending: false });
  return { cards: (data ?? []) as RemotePartnerCard[], error: error?.message ?? null };
}

export async function saveRemotePartnerCard(input: {
  id?: string;
  text: string;
  intensity: CommandIntensity;
  active: boolean;
  includeInRandom: boolean;
}): Promise<{ card: RemotePartnerCard | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { card: null, error: "remote_error" };
  const { data, error } = await supabase
    .rpc("save_remote_partner_card", {
      p_id: input.id ?? null,
      p_text: input.text,
      p_intensity: input.intensity,
      p_active: input.active,
      p_include_in_random: input.includeInRandom,
    })
    .maybeSingle<RemotePartnerCard>();
  return { card: data ?? null, error: error?.message ?? null };
}

export async function deleteRemotePartnerCard(id: string): Promise<{ error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { error: "remote_error" };
  const { error } = await supabase.rpc("delete_remote_partner_card", { p_id: id });
  return { error: error?.message ?? null };
}

async function callSessionRpc(
  fn: string,
  args: Record<string, unknown>,
): Promise<{ session: RemoteGameSession | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { session: null, error: "remote_error" };
  const { data, error } = await supabase.rpc(fn, args).maybeSingle<RemoteGameSession>();
  return { session: data ?? null, error: error?.message ?? null };
}

export function startRemotePartnerCardNight(
  session: RemoteGameSession,
  targetCount: number,
  layout: RemotePartnerCardLayout,
  source: CommandSourceFilter = "all",
) {
  return callSessionRpc("start_remote_partner_card_night", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_target_count: targetCount,
    p_layout: layout,
    p_source: source,
  });
}

export function dealRemotePartnerCardCandidates(
  session: RemoteGameSession,
  state: RemotePartnerCardState,
  source: CommandSourceFilter = state.source,
) {
  return callSessionRpc("deal_remote_partner_card_candidates", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
    p_source: source,
  });
}

export function selectRemotePartnerCard(
  session: RemoteGameSession,
  state: RemotePartnerCardState,
  cardId: string,
) {
  return callSessionRpc("select_remote_partner_card", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
    p_card_id: cardId,
  });
}

export function startRemotePartnerCardExecution(
  session: RemoteGameSession,
  state: RemotePartnerCardState,
) {
  return callSessionRpc("start_remote_partner_card_execution", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
  });
}

export function finishRemotePartnerCard(
  session: RemoteGameSession | null,
  state: RemotePartnerCardState,
  outcome: RemotePartnerCardOutcome,
  favorite: boolean,
  repeat: boolean,
) {
  if (!session) {
    return Promise.resolve({ session: null, error: "remote_error" });
  }
  return callSessionRpc("finish_remote_partner_card", {
    p_session_id: session.id,
    p_expected_revision: session.revision,
    p_night_id: state.nightId,
    p_outcome: outcome,
    p_favorite: favorite,
    p_repeat: repeat,
  });
}
