import { clearAllLocalPlayData, localPlayStorage, setLocalPlayPersistenceMode } from "./localPlayStorage";
import { clearLocalCoupleProfile, loadLocalCoupleProfile } from "./localCoupleProfile";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DURATIONS, LEVEL_ORDER, PREFERENCE_ITEMS, STORAGE_KEY } from "./constants";
import type {
  Achievement,
  AppSettings,
  AppState,
  Couple,
  CurrencyKey,
  DurationMode,
  GameLevel,
  GameSession,
  Player,
  PlayerSlot,
  PreferenceChoice,
  PrivateDeckCard,
  Wallet,
} from "./types";

/**
 * Local-first persistence layer.
 * Every mutation goes through this store, so swapping localStorage for
 * Lovable Cloud later only touches this file.
 */

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

/** Pure — computes the mutual set from a session's own preferences/level, never from outside state. */
function computeMutualIds(session: GameSession): string[] {
  const a = session.preferences.player1 ?? {};
  const b = session.preferences.player2 ?? {};
  const level = session.game_level ?? "romantic";
  return PREFERENCE_ITEMS.filter((item) => LEVEL_ORDER[item.minLevel] <= LEVEL_ORDER[level])
    .filter((item) => {
      const x = a[item.id];
      const y = b[item.id];
      if (x === "not_tonight" || y === "not_tonight") return false;
      // Safe logic: both want, or one wants and the other is a maybe.
      if (x === "want" && y === "want") return true;
      return (x === "want" && y === "maybe") || (x === "maybe" && y === "want");
    })
    .map((i) => i.id);
}

const emptyWallet = (player_id: string): Wallet => ({
  player_id,
  love_points: 0,
  scratch_tokens: 0,
  command_tokens: 0,
  fire_tokens: 0,
});

const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  {
    id: "first_night",
    title_ar: "أول ليلة",
    title_en: "First night",
    emoji: "Moon",
    unlocked: false,
  },
  {
    id: "streak_3",
    title_ar: "٣ ليالٍ متتالية",
    title_en: "3 night streak",
    emoji: "Flame",
    unlocked: false,
  },
  {
    id: "first_card",
    title_ar: "أول بطاقة خاصة",
    title_en: "First private card",
    emoji: "Layers3",
    unlocked: false,
  },
  {
    id: "mutual_master",
    title_ar: "توافق تام",
    title_en: "Perfect match",
    emoji: "HeartHandshake",
    unlocked: false,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  language: "ar",
  theme: "light",
  sound: true,
  haptics: true,
  animations: true,
  hide_previews: false,
  age_confirmed: false,
  after_hours_ack: false,
};

const initialState: AppState = {
  couple: null,
  players: null,
  wallets: {
    player1: emptyWallet("player1"),
    player2: emptyWallet("player2"),
  },
  session: null,
  deck: [],
  achievements: DEFAULT_ACHIEVEMENTS,
  settings: DEFAULT_SETTINGS,
};

function load(): AppState {
  if (typeof window === "undefined") return initialState;
  try {
    const raw = localPlayStorage.getItem(STORAGE_KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...initialState,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      wallets: { ...initialState.wallets, ...(parsed.wallets ?? {}) },
      achievements: parsed.achievements?.length ? parsed.achievements : DEFAULT_ACHIEVEMENTS,
    };
  } catch {
    return initialState;
  }
}

export type LocalPlayMode = "undecided" | "persistent" | "ephemeral";

interface StoreValue {
  state: AppState;
  hydrated: boolean;
  persistenceMode: LocalPlayMode;
  startPersistentLocalPlay: () => void;
  startEphemeralLocalPlay: () => void;
  leaveLocalPlay: () => void;
  /** setup */
  confirmAge: () => void;
  saveCouple: (p1: Omit<Player, "id" | "slot">, p2: Omit<Player, "id" | "slot">) => void;
  /** session */
  startSession: () => GameSession;
  setDuration: (mode: DurationMode) => void;
  setLevel: (level: GameLevel) => void;
  ackAfterHours: () => void;
  setPreferences: (slot: PlayerSlot, answers: Record<string, PreferenceChoice>) => void;
  activateSession: () => void;
  pauseSession: () => void;
  completeSession: () => void;
  cancelSession: () => void;
  addPoints: (slot: PlayerSlot, points: number) => void;
  /** Grant any wallet currency (used by game engines). */
  grantCurrency: (slot: PlayerSlot, amounts: Partial<Omit<Wallet, "player_id">>) => void;
  /**
   * Safely decrements one currency. Never lets a balance go negative —
   * returns false (no-op) if the player can't afford `amount`. Callers own
   * idempotency at the round level (e.g. a `tokenConsumed` flag) — this
   * helper just guards the wallet arithmetic itself.
   */
  spendCurrency: (slot: PlayerSlot, currency: CurrencyKey, amount: number) => boolean;
  /** Advance the round counter of the active session. */
  bumpRound: (round: number) => void;
  /** Record the winner of the active session (never random). */
  setWinner: (slot: PlayerSlot) => void;
  /** deck */
  upsertCard: (card: Partial<PrivateDeckCard> & { title: string }) => void;
  deleteCard: (id: string) => void;
  toggleCardActive: (id: string) => void;
  setCardApproval: (
    id: string,
    slot: PlayerSlot,
    status: PrivateDeckCard["player1_status"],
  ) => void;
  /** settings */
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetAll: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);
const ACCOUNT_MODE_SESSION_KEY = "afterhours:entry-mode";

function freshInitialState(ageConfirmed = false): AppState {
  return {
    ...initialState,
    wallets: {
      player1: emptyWallet("player1"),
      player2: emptyWallet("player2"),
    },
    achievements: DEFAULT_ACHIEVEMENTS.map((achievement) => ({ ...achievement })),
    settings: { ...DEFAULT_SETTINGS, age_confirmed: ageConfirmed },
  };
}

function freshEphemeralState(): AppState {
  const base = freshInitialState(true);
  const saved = loadLocalCoupleProfile();
  if (!saved) return base;
  return {
    ...base,
    couple: {
      id: uid(),
      created_at: saved.savedAt,
      streak_nights: 0,
      couple_level: 1,
      total_games: 0,
      last_game_label: null,
    },
    players: {
      player1: { id: uid(), slot: "player1", ...saved.player1 },
      player2: { id: uid(), slot: "player2", ...saved.player2 },
    },
  };
}

function rememberAccountMode(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (enabled) window.sessionStorage.setItem(ACCOUNT_MODE_SESSION_KEY, "account");
    else window.sessionStorage.removeItem(ACCOUNT_MODE_SESSION_KEY);
  } catch {
    /* Mode can still remain in memory for this tab. */
  }
}

function shouldResumeAccountMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(ACCOUNT_MODE_SESSION_KEY) === "account";
  } catch {
    return false;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [hydrated, setHydrated] = useState(false);
  const [persistenceMode, setPersistenceMode] = useState<LocalPlayMode>("undecided");

  useEffect(() => {
    if (shouldResumeAccountMode()) {
      setLocalPlayPersistenceMode("persistent");
      setPersistenceMode("persistent");
      setState(load());
    } else {
      setLocalPlayPersistenceMode("ephemeral");
      setPersistenceMode("undecided");
      setState(freshInitialState());
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || persistenceMode !== "persistent") return;
    try {
      localPlayStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable — session stays in memory */
    }
  }, [state, hydrated, persistenceMode]);

  const startPersistentLocalPlay = useCallback(() => {
    rememberAccountMode(true);
    setLocalPlayPersistenceMode("persistent");
    setPersistenceMode("persistent");
    setState(load());
  }, []);

  const startEphemeralLocalPlay = useCallback(() => {
    rememberAccountMode(false);
    setLocalPlayPersistenceMode("ephemeral");
    setPersistenceMode("ephemeral");
    setState(freshEphemeralState());
  }, []);

  const leaveLocalPlay = useCallback(() => {
    rememberAccountMode(false);
    setLocalPlayPersistenceMode("ephemeral");
    setPersistenceMode("undecided");
    setState(freshInitialState());
  }, []);

  const patch = useCallback((fn: (s: AppState) => AppState) => setState((s) => fn(s)), []);

  const confirmAge = useCallback(
    () => patch((s) => ({ ...s, settings: { ...s.settings, age_confirmed: true } })),
    [patch],
  );

  const saveCouple = useCallback<StoreValue["saveCouple"]>(
    (p1, p2) =>
      patch((s) => {
        const couple: Couple = s.couple ?? {
          id: uid(),
          created_at: new Date().toISOString(),
          streak_nights: 0,
          couple_level: 1,
          total_games: 0,
          last_game_label: null,
        };
        return {
          ...s,
          couple,
          players: {
            player1: { id: s.players?.player1.id ?? uid(), slot: "player1", ...p1 },
            player2: { id: s.players?.player2.id ?? uid(), slot: "player2", ...p2 },
          },
        };
      }),
    [patch],
  );

  const startSession = useCallback(() => {
    const session: GameSession = {
      id: uid(),
      couple_id: "local",
      status: "active",
      game_level: "after_hours",
      duration_mode: "unlimited",
      started_at: new Date().toISOString(),
      completed_at: null,
      current_round: 0,
      total_rounds: DURATIONS.find((duration) => duration.key === "unlimited")?.rounds ?? 12,
      winner_player_id: null,
      created_at: new Date().toISOString(),
      scores: { player1: 0, player2: 0 },
      preferences: {},
      // Setup is intentionally frictionless: every built-in category starts
      // available. Each revealed action still requires an in-the-moment yes.
      mutual_preference_ids: PREFERENCE_ITEMS.map((item) => item.id),
    };
    patch((s) => ({
      ...s,
      session: { ...session, couple_id: s.couple?.id ?? "local" },
    }));
    return session;
  }, [patch]);

  const withSession = useCallback(
    (fn: (session: GameSession, s: AppState) => GameSession) =>
      patch((s) => (s.session ? { ...s, session: fn(s.session, s) } : s)),
    [patch],
  );

  const setDuration = useCallback<StoreValue["setDuration"]>(
    (mode) =>
      withSession((session) => ({
        ...session,
        duration_mode: mode,
        total_rounds: DURATIONS.find((d) => d.key === mode)?.rounds ?? 5,
      })),
    [withSession],
  );

  const setLevel = useCallback<StoreValue["setLevel"]>(
    (level) => withSession((session) => ({ ...session, game_level: level })),
    [withSession],
  );

  const ackAfterHours = useCallback(
    () => patch((s) => ({ ...s, settings: { ...s.settings, after_hours_ack: true } })),
    [patch],
  );

  const setPreferences = useCallback<StoreValue["setPreferences"]>(
    (slot, answers) =>
      withSession((session) => {
        const next: GameSession = {
          ...session,
          preferences: { ...session.preferences, [slot]: answers },
        };
        // Atomic: the mutual set is derived from `next` (the session being
        // constructed right now), never from a captured/stale closure —
        // this is what makes it safe to read immediately after the call
        // that stores the second player's answers.
        return { ...next, mutual_preference_ids: computeMutualIds(next) };
      }),
    [withSession],
  );

  const activateSession = useCallback(
    () =>
      withSession((session) => ({
        ...session,
        status: "active",
        started_at: session.started_at ?? new Date().toISOString(),
      })),
    [withSession],
  );

  const pauseSession = useCallback(
    () => withSession((session) => ({ ...session, status: "paused" })),
    [withSession],
  );

  const completeSession = useCallback(
    () =>
      patch((s) => {
        if (!s.session || !s.couple) return s;
        const session: GameSession = {
          ...s.session,
          status: "completed",
          completed_at: new Date().toISOString(),
        };
        const total = s.couple.total_games + 1;
        return {
          ...s,
          session: null,
          couple: {
            ...s.couple,
            total_games: total,
            streak_nights: s.couple.streak_nights + 1,
            couple_level: 1 + Math.floor(total / 3),
            last_game_label: session.game_level,
          },
          achievements: s.achievements.map((a) =>
            a.id === "first_night" ? { ...a, unlocked: true } : a,
          ),
        };
      }),
    [patch],
  );

  const cancelSession = useCallback(() => patch((s) => ({ ...s, session: null })), [patch]);

  const addPoints = useCallback<StoreValue["addPoints"]>(
    (slot, points) =>
      patch((s) => ({
        ...s,
        session: s.session
          ? {
              ...s.session,
              scores: {
                ...s.session.scores,
                [slot]: Math.max(0, s.session.scores[slot] + points),
              },
            }
          : s.session,
        wallets: {
          ...s.wallets,
          [slot]: {
            ...s.wallets[slot],
            love_points: Math.max(0, s.wallets[slot].love_points + points),
          },
        },
      })),
    [patch],
  );

  const grantCurrency = useCallback<StoreValue["grantCurrency"]>(
    (slot, amounts) =>
      patch((s) => {
        const w = s.wallets[slot];
        return {
          ...s,
          wallets: {
            ...s.wallets,
            [slot]: {
              ...w,
              love_points: w.love_points + (amounts.love_points ?? 0),
              scratch_tokens: w.scratch_tokens + (amounts.scratch_tokens ?? 0),
              command_tokens: w.command_tokens + (amounts.command_tokens ?? 0),
              fire_tokens: w.fire_tokens + (amounts.fire_tokens ?? 0),
            },
          },
        };
      }),
    [patch],
  );

  const spendCurrency = useCallback<StoreValue["spendCurrency"]>(
    (slot, currency, amount) => {
      if (amount <= 0) return true;
      if (state.wallets[slot][currency] < amount) return false;
      patch((s) => {
        const w = s.wallets[slot];
        if (w[currency] < amount) return s; // race guard — never go negative
        return {
          ...s,
          wallets: { ...s.wallets, [slot]: { ...w, [currency]: w[currency] - amount } },
        };
      });
      return true;
    },
    [state.wallets, patch],
  );

  const bumpRound = useCallback<StoreValue["bumpRound"]>(
    (round) => withSession((session) => ({ ...session, current_round: round })),
    [withSession],
  );

  const setWinner = useCallback<StoreValue["setWinner"]>(
    (slot) =>
      patch((s) =>
        s.session
          ? { ...s, session: { ...s.session, winner_player_id: s.players?.[slot].id ?? slot } }
          : s,
      ),
    [patch],
  );

  const upsertCard = useCallback<StoreValue["upsertCard"]>(
    (card) =>
      patch((s) => {
        const existing = card.id ? s.deck.find((c) => c.id === card.id) : undefined;
        const next: PrivateDeckCard = {
          id: existing?.id ?? uid(),
          couple_id: s.couple?.id ?? "local",
          title: card.title,
          short_description: card.short_description ?? "",
          category: card.category ?? "romance",
          intensity: card.intensity ?? "romantic",
          created_by: card.created_by ?? existing?.created_by ?? "player1",
          player1_status:
            card.player1_status ??
            existing?.player1_status ??
            (card.created_by === "player2" ? "pending" : "approved"),
          player2_status:
            card.player2_status ??
            existing?.player2_status ??
            (card.created_by === "player2" ? "approved" : "pending"),
          active: card.active ?? existing?.active ?? true,
          created_at: existing?.created_at ?? new Date().toISOString(),
        };
        return {
          ...s,
          deck: existing ? s.deck.map((c) => (c.id === next.id ? next : c)) : [next, ...s.deck],
          achievements: s.achievements.map((a) =>
            a.id === "first_card" ? { ...a, unlocked: true } : a,
          ),
        };
      }),
    [patch],
  );

  const deleteCard = useCallback(
    (id: string) => patch((s) => ({ ...s, deck: s.deck.filter((c) => c.id !== id) })),
    [patch],
  );

  const toggleCardActive = useCallback(
    (id: string) =>
      patch((s) => ({
        ...s,
        deck: s.deck.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
      })),
    [patch],
  );

  const setCardApproval = useCallback<StoreValue["setCardApproval"]>(
    (id, slot, status) =>
      patch((s) => ({
        ...s,
        deck: s.deck.map((c) =>
          c.id === id
            ? { ...c, [slot === "player1" ? "player1_status" : "player2_status"]: status }
            : c,
        ),
      })),
    [patch],
  );

  const updateSettings = useCallback<StoreValue["updateSettings"]>(
    (p) => patch((s) => ({ ...s, settings: { ...s.settings, ...p } })),
    [patch],
  );

  const resetAll = useCallback(() => {
    clearLocalCoupleProfile();
    clearAllLocalPlayData();
    setState({ ...initialState, settings: { ...DEFAULT_SETTINGS, age_confirmed: true } });
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      hydrated,
      persistenceMode,
      startPersistentLocalPlay,
      startEphemeralLocalPlay,
      leaveLocalPlay,
      confirmAge,
      saveCouple,
      startSession,
      setDuration,
      setLevel,
      ackAfterHours,
      setPreferences,
      activateSession,
      pauseSession,
      completeSession,
      cancelSession,
      addPoints,
      grantCurrency,
      spendCurrency,
      bumpRound,
      setWinner,
      upsertCard,
      deleteCard,
      toggleCardActive,
      setCardApproval,
      updateSettings,
      resetAll,
    }),
    [
      state,
      hydrated,
      persistenceMode,
      startPersistentLocalPlay,
      startEphemeralLocalPlay,
      leaveLocalPlay,
      confirmAge,
      saveCouple,
      startSession,
      setDuration,
      setLevel,
      ackAfterHours,
      setPreferences,
      activateSession,
      pauseSession,
      completeSession,
      cancelSession,
      addPoints,
      grantCurrency,
      spendCurrency,
      bumpRound,
      setWinner,
      upsertCard,
      deleteCard,
      toggleCardActive,
      setCardApproval,
      updateSettings,
      resetAll,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export function isCardApproved(card: PrivateDeckCard) {
  return card.player1_status === "approved" && card.player2_status === "approved";
}

export function cardStatusKey(card: PrivateDeckCard) {
  if (!card.active) return "not_active_tonight";
  if (isCardApproved(card)) return "approved_by_both";
  if (card.player1_status === "rejected" || card.player2_status === "rejected")
    return "not_active_tonight";
  return "pending_partner";
}
