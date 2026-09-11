import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Brain, Flame, Gift, Trophy, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
} from "@/components/afterhours/base";
import { BoardGrid } from "@/components/afterhours/ludoBoard";
import { Dice3D } from "@/components/afterhours/dice3d";
import {
  RewardExperienceChoice,
  WinnerRewardExperience,
  type RewardExperienceType,
} from "@/components/afterhours/rewardCards";
import {
  BOARD_STORAGE_KEY,
  armStoredExtraRoll,
  createBoardState,
  eligibleQuickRewards,
  movablePieces,
  movePiece,
  normalizeBoardState,
  passRoll,
  rollDie,
  type BoardReward,
  type BoardState,
  type PieceId,
  type WinnerRewardType,
} from "@/lib/game/board";
import { reportDirectorRoundResult } from "@/lib/game/directorReturn";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/board")({
  validateSearch: (search: Record<string, unknown>) => ({
    source:
      search["source"] === "director"
        ? ("director" as const)
        : ("standalone" as const),
    returnTo: (search["returnTo"] === "/night/play"
      ? "/night/play"
      : "/night") as "/night" | "/night/play",
  }),
  head: () => ({
    meta: [
      { title: "لودو الحب — AFTER HOURS" },
      {
        name: "description",
        content:
          "لودو زوجية حقيقية: نرد، أربع قطع لكل لاعب، أسر ومكافآت سريعة.",
      },
      { property: "og:title", content: "لودو الحب — AFTER HOURS" },
      {
        property: "og:description",
        content: "اتقدموا على اللوحة وافتحوا مفاجآت الطريق.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CoupleBoardRoute,
});

interface EventInfo {
  title: string;
  body?: string | undefined;
  reward?: BoardReward | undefined;
  quickReward?: boolean | undefined;
  owner?: BoardState["turn"] | undefined;
}

interface StoredRewardExperience {
  type: RewardExperienceType;
  completed: boolean;
}

const DICE_ROLL_MS = 1800;
const MOVE_STEP_MS = 145;
const rewardStorageKey = (sessionId: string) =>
  `after-hours:board-reward-experience:v1:${sessionId}`;

let gameAudioContext: AudioContext | null = null;

function audioContext() {
  if (typeof window === "undefined") return null;
  gameAudioContext ??= new window.AudioContext();
  void gameAudioContext.resume();
  return gameAudioContext;
}

function playDiceSound(enabled: boolean) {
  if (!enabled) return;
  const context = audioContext();
  if (!context) return;
  const start = context.currentTime;

  const noiseHit = (
    at: number,
    duration: number,
    frequency: number,
    amount: number,
    filterType: BiquadFilterType = "bandpass",
  ) => {
    const frameCount = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let frame = 0; frame < frameCount; frame += 1) {
      data[frame] =
        (Math.random() * 2 - 1) * Math.pow(1 - frame / frameCount, 2.7);
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, at);
    filter.Q.value = filterType === "bandpass" ? 1.45 : 0.8;
    gain.gain.setValueAtTime(amount, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(at);
  };

  const whooshDuration = 0.82;
  const whooshFrames = Math.floor(context.sampleRate * whooshDuration);
  const whooshBuffer = context.createBuffer(
    1,
    whooshFrames,
    context.sampleRate,
  );
  const whooshData = whooshBuffer.getChannelData(0);
  for (let frame = 0; frame < whooshFrames; frame += 1) {
    const progress = frame / whooshFrames;
    whooshData[frame] = (Math.random() * 2 - 1) * Math.sin(Math.PI * progress);
  }
  const whoosh = context.createBufferSource();
  const whooshFilter = context.createBiquadFilter();
  const whooshGain = context.createGain();
  whoosh.buffer = whooshBuffer;
  whooshFilter.type = "bandpass";
  whooshFilter.frequency.setValueAtTime(720, start);
  whooshFilter.frequency.exponentialRampToValueAtTime(
    260,
    start + whooshDuration,
  );
  whooshGain.gain.setValueAtTime(0.0001, start);
  whooshGain.gain.exponentialRampToValueAtTime(0.055, start + 0.08);
  whooshGain.gain.exponentialRampToValueAtTime(0.0001, start + whooshDuration);
  whoosh.connect(whooshFilter).connect(whooshGain).connect(context.destination);
  whoosh.start(start);

  [0.02, 0.1, 0.2, 0.33, 0.49, 0.69, 0.93, 1.19, 1.46].forEach(
    (delay, index) => {
      noiseHit(
        start + delay,
        0.055,
        1120 + ((index * 379) % 1500),
        0.075 * (1 - index * 0.055),
      );
    },
  );

  const landing = start + DICE_ROLL_MS / 1000 - 0.08;
  const thud = context.createOscillator();
  const thudGain = context.createGain();
  thud.type = "sine";
  thud.frequency.setValueAtTime(135, landing);
  thud.frequency.exponentialRampToValueAtTime(38, landing + 0.34);
  thudGain.gain.setValueAtTime(0.26, landing);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, landing + 0.4);
  thud.connect(thudGain).connect(context.destination);
  thud.start(landing);
  thud.stop(landing + 0.42);
  noiseHit(landing, 0.13, 780, 0.16, "lowpass");
}

function playPawnStepSound(enabled: boolean, step: number) {
  if (!enabled) return;
  const context = audioContext();
  if (!context) return;
  const at = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(420 + (step % 3) * 45, at);
  oscillator.frequency.exponentialRampToValueAtTime(260, at + 0.055);
  gain.gain.setValueAtTime(0.045, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + 0.075);
}

function playCaptureSound(enabled: boolean) {
  if (!enabled) return;
  const context = audioContext();
  if (!context) return;
  const start = context.currentTime;
  [330, 247, 165].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = start + index * 0.055;
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(
      frequency * 0.62,
      at + 0.11,
    );
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.065, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.13);
  });
}

function legacyRewardType(type: RewardExperienceType): WinnerRewardType {
  if (type === "position_cards") return "scratch";
  if (type === "command_cards") return "command";
  return "mystery";
}

function experienceFromLegacy(
  type: WinnerRewardType | null,
): RewardExperienceType | null {
  if (type === "scratch") return "position_cards";
  if (type === "command") return "command_cards";
  if (type === "mystery") return "custom_command";
  return null;
}

function loadRewardExperience(
  sessionId: string,
): StoredRewardExperience | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(rewardStorageKey(sessionId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredRewardExperience>;
    if (
      parsed.type !== "position_cards" &&
      parsed.type !== "command_cards" &&
      parsed.type !== "custom_command"
    ) {
      return null;
    }
    return { type: parsed.type, completed: parsed.completed === true };
  } catch {
    return null;
  }
}

function saveRewardExperience(
  sessionId: string,
  value: StoredRewardExperience | null,
) {
  if (typeof window === "undefined") return;
  try {
    if (value)
      localPlayStorage.setItem(
        rewardStorageKey(sessionId),
        JSON.stringify(value),
      );
    else localPlayStorage.removeItem(rewardStorageKey(sessionId));
  } catch {
    /* winner flow remains usable in memory */
  }
}

function GiftInventory({
  count,
  armed,
  disabled,
  onUse,
}: {
  count: number;
  armed: boolean;
  disabled: boolean;
  onUse: () => void;
}) {
  return (
    <div className="flex min-w-[8.5rem] flex-col items-center gap-1 text-center">
      <div
        className="flex items-center gap-1.5 rounded-full border border-[#d4ad59]/55 bg-[#fff8e9] px-3 py-1 text-[11px] font-black text-[#6d4a19] shadow-sm"
        aria-label={`مخزون الرميات الإضافية: ${count}`}
      >
        <Gift className="size-3.5" aria-hidden />
        <span>رمية إضافية × {count}</span>
      </div>
      {armed ? (
        <span className="text-[10px] font-bold text-[#087554]">
          الهدية مفعّلة للرمية دي
        </span>
      ) : count > 0 ? (
        <button
          type="button"
          disabled={disabled}
          onClick={onUse}
          className="min-h-9 rounded-full bg-[#6d4a19] px-3 text-[11px] font-black text-white disabled:cursor-not-allowed disabled:opacity-45"
        >
          استخدمها دلوقتي
        </button>
      ) : (
        <span className="text-[10px] text-muted-foreground">
          اجمع هدية من خانات الصندوق
        </span>
      )}
    </div>
  );
}

function EventNotice({
  event,
  onClose,
  onChange,
}: {
  event: EventInfo;
  onClose: () => void;
  onChange: () => void;
}) {
  return (
    <div role="status" aria-live="polite">
      <div className="max-w-[15rem] rounded-2xl border border-[#f4c95d]/60 bg-[#fff8e9] px-3 py-2 text-start shadow-sm">
        <span className="block text-xs font-black text-[#5a1838]">
          {event.title}
        </span>
        {event.body ? (
          <span className="mt-0.5 block text-[11px] leading-relaxed text-[#67364b]">
            {event.body}
          </span>
        ) : null}
        {event.quickReward ? (
          <div className="mt-2 grid grid-cols-3 gap-1 text-[11px] font-bold">
            <button
              type="button"
              className="min-h-11 rounded-xl bg-[#0f67c8] px-2 text-white"
              onClick={onClose}
            >
              موافق
            </button>
            <button
              type="button"
              className="min-h-11 rounded-xl border border-[#a8732d]/30 px-2 text-[#67364b]"
              onClick={onChange}
            >
              تغيير
            </button>
            <button
              type="button"
              className="min-h-11 rounded-xl border border-[#a8732d]/30 px-2 text-[#67364b]"
              onClick={onClose}
            >
              مش الليلة
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="mt-2 min-h-11 w-full rounded-xl border border-[#a8732d]/30 px-3 text-xs font-bold text-[#67364b]"
            onClick={onClose}
          >
            تمام
          </button>
        )}
      </div>
    </div>
  );
}

function loadBoard(sessionId: string): BoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localPlayStorage.getItem(BOARD_STORAGE_KEY);
    if (!raw) return null;
    return normalizeBoardState(JSON.parse(raw), sessionId);
  } catch {
    return null;
  }
}

function CoupleBoardRoute() {
  const { source, returnTo } = Route.useSearch();
  const {
    state,
    hydrated,
    grantCurrency,
    addPoints,
    bumpRound,
    setWinner,
    completeSession,
  } = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { session, players, settings } = state;
  const sessionId = session?.id;

  const [board, setBoard] = useState<BoardState | null>(null);
  const [rolling, setRolling] = useState(false);
  const [moving, setMoving] = useState(false);
  const [rollingDie, setRollingDie] = useState<number | null>(null);
  const [pendingDie, setPendingDie] = useState<number | null>(null);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [resumeAsk, setResumeAsk] = useState<BoardState | null>(null);
  const [rewardExperience, setRewardExperience] =
    useState<RewardExperienceType | null>(null);
  const [rewardDone, setRewardDone] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const isDirector = board?.directorMode ?? source === "director";

  useEffect(() => {
    if (!hydrated || !sessionId || board) return;
    const saved = loadBoard(sessionId);
    if (saved && !saved.winner && saved.rolls > 0) setResumeAsk(saved);
    else setBoard(saved ?? createBoardState(sessionId, source === "director"));
  }, [board, hydrated, sessionId, source]);

  useEffect(() => {
    if (!sessionId) return;
    const stored = loadRewardExperience(sessionId);
    if (stored) {
      setRewardExperience(stored.type);
      setRewardDone(stored.completed);
      return;
    }
    if (board?.winner_reward_claimed) {
      setRewardExperience(experienceFromLegacy(board.winner_reward_type));
    }
  }, [sessionId, board?.winner_reward_claimed, board?.winner_reward_type]);

  useEffect(() => {
    if (!board) return;
    try {
      localPlayStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
    } catch {
      /* storage unavailable — board stays in memory */
    }
  }, [board]);

  useEffect(() => {
    if (
      board?.awaiting_pick &&
      board.last_die !== null &&
      pendingDie === null
    ) {
      setPendingDie(board.last_die);
    }
  }, [board?.awaiting_pick, board?.last_die, pendingDie]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const buzz = useCallback(
    (ms: number) => {
      if (!settings.haptics) return;
      if (typeof navigator !== "undefined" && "vibrate" in navigator)
        navigator.vibrate(ms);
    },
    [settings.haptics],
  );

  const payout = useCallback(
    (slot: BoardState["turn"], reward: BoardReward) => {
      if (reward.love_points > 0) addPoints(slot, reward.love_points);
      grantCurrency(slot, reward);
    },
    [addPoints, grantCurrency],
  );

  const applyMove = useCallback(
    (current: BoardState, pieceId: PieceId, die: number) => {
      const slot = current.turn;
      const outcome = movePiece(current, pieceId, die, {
        level: session?.game_level ?? "romantic",
        mutualPreferenceIds: session?.mutual_preference_ids ?? [],
      });
      if (outcome.state === current) return;

      const finishMove = () => {
        setMoving(false);
        setPendingDie(null);
        setBoard(outcome.state);
        payout(slot, outcome.reward);

        if (outcome.collided) {
          buzz(45);
          playCaptureSound(settings.sound);
        }

        if (outcome.won) {
          buzz(60);
          if (isDirector) {
            setBoard({ ...outcome.state, round_committed: true });
          } else {
            setWinner(slot);
            if (session && !outcome.state.round_committed) {
              bumpRound(
                Math.min(
                  session.total_rounds || 1,
                  (session.current_round || 0) + 1,
                ),
              );
              setBoard({ ...outcome.state, round_committed: true });
            }
          }
        }

        const hasReward = Object.values(outcome.reward).some((n) => n > 0);
        const body = [
          ...outcome.messageKeys.map((key) => t(key)),
          outcome.giftAward
            ? "رمية إضافية اتحفظت في مخزونك وتقدر تستخدمها قبل أي رمية جاية"
            : null,
          outcome.quickReward,
        ]
          .filter(Boolean)
          .join(" · ");
        if (
          !outcome.requiresMiniGame &&
          (outcome.won || hasReward || outcome.giftAward || body)
        ) {
          setEvent({
            title: outcome.won
              ? "كسبت الجولة"
              : outcome.giftAward
                ? `${players?.[slot].name ?? "اللاعب"} كسب هدية`
                : outcome.quickReward
                  ? "مكافأة سريعة"
                  : t("board_event_title"),
            body: body || undefined,
            reward: hasReward ? outcome.reward : undefined,
            quickReward: Boolean(outcome.quickReward),
            owner: slot,
          });
        }
      };

      const before = current.pieces[slot].find((piece) => piece.id === pieceId);
      const after = outcome.state.pieces[slot].find(
        (piece) => piece.id === pieceId,
      );
      if (!before || !after || !settings.animations) {
        playPawnStepSound(settings.sound, 0);
        finishMove();
        return;
      }

      const positions =
        before.position === -1
          ? [0]
          : Array.from(
              { length: Math.max(0, after.position - before.position) },
              (_, index) => before.position + index + 1,
            );
      if (positions.length === 0) {
        finishMove();
        return;
      }

      setMoving(true);
      positions.forEach((position, index) => {
        const timer = setTimeout(
          () => {
            playPawnStepSound(settings.sound, index);
            if (index === positions.length - 1) {
              finishMove();
              return;
            }
            const preview: BoardState = {
              ...current,
              last_die: die,
              awaiting_pick: false,
              pieces: {
                player1: current.pieces.player1.map((piece) => ({ ...piece })),
                player2: current.pieces.player2.map((piece) => ({ ...piece })),
              },
            };
            const previewPiece = preview.pieces[slot].find(
              (piece) => piece.id === pieceId,
            );
            if (previewPiece) previewPiece.position = position;
            setBoard(preview);
          },
          (index + 1) * MOVE_STEP_MS,
        );
        timers.current.push(timer);
      });
    },
    [
      payout,
      setWinner,
      buzz,
      session,
      bumpRound,
      t,
      isDirector,
      settings.animations,
      settings.sound,
      players,
    ],
  );

  const roll = useCallback(() => {
    if (!board || board.winner || rolling || moving || board.awaiting_pick)
      return;
    const die = rollDie();
    setRollingDie(die);
    setRolling(true);
    buzz(15);
    playDiceSound(settings.sound);

    const t1 = setTimeout(() => {
      setRolling(false);
      if (die === 6) buzz(35);

      const movable = movablePieces(board, board.turn, die);
      if (movable.length === 0) {
        setPendingDie(null);
        setBoard(passRoll(board, die));
        return;
      }
      if (movable.length === 1) {
        applyMove(board, movable[0]!, die);
        return;
      }
      setPendingDie(die);
      setBoard({ ...board, last_die: die, awaiting_pick: true });
    }, DICE_ROLL_MS);
    timers.current.push(t1);
  }, [board, rolling, moving, buzz, applyMove, settings.sound]);

  const pick = useCallback(
    (id: PieceId) => {
      if (!board || pendingDie === null) return;
      applyMove(board, id, pendingDie);
    },
    [board, pendingDie, applyMove],
  );

  const useStoredExtraRoll = useCallback(() => {
    if (!board || rolling || moving || board.awaiting_pick) return;
    const next = armStoredExtraRoll(board, board.turn);
    if (next === board) return;
    setBoard(next);
    setEvent({
      title: "الهدية جاهزة",
      body: "بعد ما تحرّك القطعة هتاخد رمية إضافية، حتى لو النرد مش ٦.",
      owner: board.turn,
    });
    buzz(25);
  }, [board, rolling, moving, buzz]);

  const changeQuickReward = useCallback(() => {
    if (!session) return;
    const choices = eligibleQuickRewards({
      level: session.game_level ?? "romantic",
      mutualPreferenceIds: session.mutual_preference_ids,
    }).filter((reward) => reward.text !== event?.body);
    if (choices.length === 0) {
      setEvent(null);
      return;
    }
    const next = choices[Math.floor(Math.random() * choices.length)]!;
    setEvent({
      title: "مكافأة سريعة",
      body: next.text,
      quickReward: true,
      owner: event?.owner ?? board?.turn,
    });
  }, [board?.turn, event?.body, event?.owner, session]);

  const chooseReward = useCallback(
    (type: RewardExperienceType) => {
      if (!board || !board.winner || board.winner_reward_claimed || !session)
        return;
      const nextBoard: BoardState = {
        ...board,
        winner_reward_claimed: true,
        winner_reward_type: legacyRewardType(type),
      };
      setBoard(nextBoard);
      setRewardExperience(type);
      setRewardDone(false);
      saveRewardExperience(session.id, { type, completed: false });
      buzz(30);
    },
    [board, session, buzz],
  );

  const completeRewardExperience = useCallback(() => {
    if (!session || !rewardExperience) return;
    setRewardDone(true);
    saveRewardExperience(session.id, {
      type: rewardExperience,
      completed: true,
    });
  }, [session, rewardExperience]);

  const restart = useCallback(() => {
    if (!session) return;
    setBoard(createBoardState(session.id));
    setRolling(false);
    setMoving(false);
    setRollingDie(null);
    setPendingDie(null);
    setEvent(null);
    setResumeAsk(null);
    setRewardExperience(null);
    setRewardDone(false);
    saveRewardExperience(session.id, null);
  }, [session]);

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!session || !players) {
    return (
      <Screen>
        <div className="pt-16">
          <h1 className="sr-only">لودو الحب — AFTER HOURS</h1>
          <EmptyState
            emoji="Dices"
            title={t("no_session")}
            body={t("no_session_sub")}
            action={
              <AhButton
                className="mt-2"
                onClick={() => navigate({ to: "/night/setup" })}
              >
                {t("start_new_night")}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  if (!board) {
    return (
      <>
        <Screen className="flex items-center justify-center">
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        </Screen>
        <ConfirmDialog
          open={!!resumeAsk}
          onOpenChange={(open) => {
            if (!open && resumeAsk) {
              setBoard(resumeAsk);
              setResumeAsk(null);
            }
          }}
          title={t("board_resume_title")}
          body={t("board_resume_body")}
          confirmLabel={t("board_new_game")}
          onConfirm={() => {
            setBoard(
              createBoardState(
                session.id,
                resumeAsk?.directorMode ?? source === "director",
              ),
            );
            setResumeAsk(null);
            setRewardExperience(null);
            setRewardDone(false);
            saveRewardExperience(session.id, null);
          }}
        />
      </>
    );
  }

  const winnerPlayer = board.winner ? players[board.winner] : null;
  const selectable =
    board.awaiting_pick && pendingDie !== null
      ? movablePieces(board, board.turn, pendingDie)
      : [];

  return (
    <>
      <Screen>
        <button
          type="button"
          aria-label={t("board_exit")}
          onClick={() => setConfirmExit(true)}
          className="fixed start-4 top-[max(1rem,env(safe-area-inset-top))] z-50 grid size-10 place-items-center rounded-full border border-border bg-background/90 text-foreground shadow-sm backdrop-blur"
        >
          <X className="size-5" />
        </button>

        <div className="flex min-h-[calc(100svh-2rem)] flex-col items-center justify-center gap-2 py-2">
          {!board.pendingMiniGame &&
          !board.winner &&
          (board.turn === "player2" || event?.owner === "player2") ? (
            <div className="flex min-h-24 w-full rotate-180 flex-wrap items-center justify-center gap-2">
              {board.turn === "player2" ? (
                <>
                  <Dice3D
                    value={rollingDie ?? board.last_die}
                    rolling={rolling}
                    disabled={board.awaiting_pick || moving}
                    onRoll={roll}
                    label={t("board_roll")}
                    minimal
                  />
                  <GiftInventory
                    count={board.gift_inventory.player2.extra_rolls}
                    armed={board.armed_extra_roll === "player2"}
                    disabled={rolling || moving || board.awaiting_pick}
                    onUse={useStoredExtraRoll}
                  />
                </>
              ) : null}
              {event &&
              (event.owner === "player2" ||
                (!event.owner && board.turn === "player2")) ? (
                <EventNotice
                  event={event}
                  onClose={() => setEvent(null)}
                  onChange={changeQuickReward}
                />
              ) : null}
            </div>
          ) : (
            <div className="min-h-24" aria-hidden />
          )}

          <BoardGrid
            players={players}
            pieces={board.pieces}
            turn={board.turn}
            selectable={selectable}
            onPick={pick}
          />

          {!board.pendingMiniGame &&
          !board.winner &&
          (board.turn === "player1" || event?.owner === "player1") ? (
            <div className="flex min-h-24 w-full flex-wrap items-center justify-center gap-2">
              {board.turn === "player1" ? (
                <>
                  <Dice3D
                    value={rollingDie ?? board.last_die}
                    rolling={rolling}
                    disabled={board.awaiting_pick || moving}
                    onRoll={roll}
                    label={t("board_roll")}
                    minimal
                  />
                  <GiftInventory
                    count={board.gift_inventory.player1.extra_rolls}
                    armed={board.armed_extra_roll === "player1"}
                    disabled={rolling || moving || board.awaiting_pick}
                    onUse={useStoredExtraRoll}
                  />
                </>
              ) : null}
              {event &&
              (event.owner === "player1" ||
                (!event.owner && board.turn === "player1")) ? (
                <EventNotice
                  event={event}
                  onClose={() => setEvent(null)}
                  onChange={changeQuickReward}
                />
              ) : null}
            </div>
          ) : (
            <div className="min-h-24" aria-hidden />
          )}

          {board.pendingMiniGame?.type === "know_me" ? (
            <Panel className="animate-rise space-y-3 text-center">
              <Brain className="mx-auto size-8 text-primary" aria-hidden />
              <p className="text-base font-bold">
                {t("know_me_board_cta_title")}
              </p>
              <p className="text-sm text-muted-foreground">
                {t("know_me_board_cta_body")}
              </p>
              <AhButton
                block
                onClick={() =>
                  navigate({
                    to: "/night/know-me",
                    search: {
                      source: "board",
                      returnTo: "/night",
                      player: null,
                    },
                  })
                }
              >
                {t("know_me_board_cta_button")}
              </AhButton>
            </Panel>
          ) : board.pendingMiniGame?.type === "dare" ? (
            <Panel className="animate-rise space-y-3 text-center">
              <Flame className="mx-auto size-8 text-accent" aria-hidden />
              <p className="text-base font-bold">{t("dare_board_cta_title")}</p>
              <p className="text-sm text-muted-foreground">
                {t("dare_board_cta_body")}
              </p>
              <AhButton
                block
                onClick={() =>
                  navigate({
                    to: "/night/dare",
                    search: {
                      source: "board",
                      returnTo: "/night",
                      player: null,
                    },
                  })
                }
              >
                {t("dare_board_cta_button")}
              </AhButton>
            </Panel>
          ) : null}

          {board.winner ? (
            <Panel className="animate-rise space-y-5 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-coral/12 text-coral-strong">
                <Trophy className="size-7" />
              </div>
              <div>
                <p className="text-xl font-black">كسبت الجولة</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {winnerPlayer?.name} هو صاحب الاختيار
                </p>
              </div>

              {!board.winner_reward_claimed ? (
                <RewardExperienceChoice
                  selected={rewardExperience}
                  onSelect={chooseReward}
                />
              ) : rewardExperience && !rewardDone && board.winner ? (
                <WinnerRewardExperience
                  type={rewardExperience}
                  sessionId={session.id}
                  winner={board.winner}
                  player1Name={players.player1.name}
                  player2Name={players.player2.name}
                  onDone={completeRewardExperience}
                />
              ) : rewardDone ? (
                <Panel className="border border-success/30 bg-success/8 text-center">
                  <p className="font-bold text-success">تمت مكافأة الجولة</p>
                </Panel>
              ) : null}

              <div className="grid gap-2 pt-2">
                {isDirector ? (
                  <AhButton
                    block
                    onClick={() => {
                      if (session && board.winner) {
                        reportDirectorRoundResult(session.id, {
                          gameType: "couple_board",
                          completed: true,
                          playerIds: [board.winner],
                        });
                      }
                      navigate({ to: returnTo });
                    }}
                  >
                    {t("director_back_to_director")}
                  </AhButton>
                ) : (
                  <>
                    <AhButton block onClick={restart}>
                      {t("board_play_again")}
                    </AhButton>
                    <AhButton
                      variant="outline"
                      size="md"
                      block
                      onClick={() => navigate({ to: returnTo })}
                    >
                      {t("board_back_hub")}
                    </AhButton>
                    <AhButton
                      variant="danger"
                      size="md"
                      block
                      onClick={() => {
                        completeSession();
                        navigate({ to: "/" });
                      }}
                    >
                      {t("end_session")}
                    </AhButton>
                  </>
                )}
              </div>
            </Panel>
          ) : null}
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmExit}
        onOpenChange={setConfirmExit}
        title={t("board_exit_confirm")}
        body={t("board_exit_body")}
        confirmLabel={t("board_exit")}
        onConfirm={() => navigate({ to: returnTo })}
      />
    </>
  );
}
