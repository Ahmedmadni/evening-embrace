import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Brain, Flame, Trophy } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AhButton, ConfirmDialog, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import {
  BoardEvent,
  BoardGrid,
  TurnHud,
} from "@/components/afterhours/board";
import { Dice3D } from "@/components/afterhours/dice3d";
import { WalletBar } from "@/components/afterhours/game";
import { AppIcon } from "@/components/afterhours/appIcon";
import { GameHeader } from "@/components/afterhours/nav";
import {
  RewardExperienceChoice,
  WinnerRewardExperience,
  type RewardExperienceType,
} from "@/components/afterhours/rewardCards";
import {
  BOARD_SIZE,
  BOARD_STORAGE_KEY,
  createBoardState,
  movablePieces,
  movePiece,
  normalizeBoardState,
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
    source: search["source"] === "director" ? ("director" as const) : ("standalone" as const),
    returnTo: (search["returnTo"] === "/night/play" ? "/night/play" : "/night") as
      "/night" | "/night/play",
  }),
  head: () => ({
    meta: [
      { title: "لعبة السهرة — AFTER HOURS" },
      { name: "description", content: "لودو زوجية كاملة: نرد، أربع قطع لكل لاعب، وخانات مفاجآت." },
      { property: "og:title", content: "لعبة السهرة — AFTER HOURS" },
      { property: "og:description", content: "اتقدموا على اللوحة وافتحوا مفاجآت الطريق." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CoupleBoardRoute,
});

interface EventInfo {
  title: string;
  body?: string | undefined;
  reward?: BoardReward | undefined;
}

interface StoredRewardExperience {
  type: RewardExperienceType;
  completed: boolean;
}

const DICE_ROLL_MS = 1050;

function playLudoSound(kind: "roll" | "step" | "capture") {
  if (typeof window === "undefined") return;
  try {
    const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind === "roll" ? "square" : "sine";
    oscillator.frequency.setValueAtTime(kind === "capture" ? 180 : kind === "roll" ? 115 : 520, now);
    if (kind === "roll") oscillator.frequency.exponentialRampToValueAtTime(70, now + 0.18);
    if (kind === "capture") oscillator.frequency.exponentialRampToValueAtTime(90, now + 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(kind === "roll" ? 0.09 : 0.055, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === "step" ? 0.1 : 0.24));
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + (kind === "step" ? 0.11 : 0.25));
    oscillator.addEventListener("ended", () => void context.close());
  } catch {
    /* Sound is an enhancement; gameplay must continue if audio is blocked. */
  }
}
const rewardStorageKey = (sessionId: string) => `after-hours:board-reward-experience:v1:${sessionId}`;

function legacyRewardType(type: RewardExperienceType): WinnerRewardType {
  if (type === "position_cards") return "scratch";
  if (type === "command_cards") return "command";
  return "mystery";
}

function experienceFromLegacy(type: WinnerRewardType | null): RewardExperienceType | null {
  if (type === "scratch") return "position_cards";
  if (type === "command") return "command_cards";
  if (type === "mystery") return "custom_command";
  return null;
}

function loadRewardExperience(sessionId: string): StoredRewardExperience | null {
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

function saveRewardExperience(sessionId: string, value: StoredRewardExperience | null) {
  if (typeof window === "undefined") return;
  try {
    if (value) localPlayStorage.setItem(rewardStorageKey(sessionId), JSON.stringify(value));
    else localPlayStorage.removeItem(rewardStorageKey(sessionId));
  } catch {
    /* winner flow remains usable in memory */
  }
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
  const { state, hydrated, grantCurrency, addPoints, bumpRound, setWinner, completeSession } =
    useStore();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { session, players, wallets, settings } = state;

  const [board, setBoard] = useState<BoardState | null>(null);
  const [rolling, setRolling] = useState(false);
  const [rollingDie, setRollingDie] = useState<number | null>(null);
  const [pendingDie, setPendingDie] = useState<number | null>(null);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [resumeAsk, setResumeAsk] = useState<BoardState | null>(null);
  const [rewardExperience, setRewardExperience] = useState<RewardExperienceType | null>(null);
  const [rewardDone, setRewardDone] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const isDirector = board?.directorMode ?? source === "director";

  useEffect(() => {
    if (!hydrated || !session || board) return;
    const saved = loadBoard(session.id);
    if (saved && !saved.winner && saved.rolls > 0) setResumeAsk(saved);
    else setBoard(saved ?? createBoardState(session.id, source === "director"));
  }, [hydrated, session?.id]);

  useEffect(() => {
    if (!session) return;
    const stored = loadRewardExperience(session.id);
    if (stored) {
      setRewardExperience(stored.type);
      setRewardDone(stored.completed);
      return;
    }
    if (board?.winner_reward_claimed) {
      setRewardExperience(experienceFromLegacy(board.winner_reward_type));
    }
  }, [session?.id, board?.winner_reward_claimed, board?.winner_reward_type]);

  useEffect(() => {
    if (!board) return;
    try {
      localPlayStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
    } catch {
      /* storage unavailable — board stays in memory */
    }
  }, [board]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const buzz = useCallback(
    (ms: number) => {
      if (!settings.haptics) return;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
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
      const outcome = movePiece(current, pieceId, die);
      playLudoSound(outcome.collided ? "capture" : "step");
      setBoard(outcome.state);
      setPendingDie(null);
      payout(slot, outcome.reward);

      if (outcome.won) {
        buzz(60);
        if (isDirector) {
          setBoard({ ...outcome.state, round_committed: true });
        } else {
          setWinner(slot);
          if (session && !outcome.state.round_committed) {
            bumpRound(Math.min(session.total_rounds || 1, (session.current_round || 0) + 1));
            setBoard({ ...outcome.state, round_committed: true });
          }
        }
      }

      const hasReward = Object.values(outcome.reward).some((n) => n > 0);
      const body = outcome.messageKeys.map((k) => t(k)).join(" · ");
      if (!outcome.requiresMiniGame && (outcome.won || hasReward || body)) {
        setEvent({
          title: outcome.won ? "كسبت الجولة" : t("board_event_title"),
          body: body || undefined,
          reward: hasReward ? outcome.reward : undefined,
        });
      }
    },
    [payout, setWinner, buzz, session, bumpRound, t, isDirector],
  );

  const roll = useCallback(() => {
    if (!board || board.winner || rolling || board.awaiting_pick) return;
    const die = rollDie();
    playLudoSound("roll");
    setRollingDie(die);
    setRolling(true);
    buzz(15);

    const t1 = setTimeout(() => {
      setRolling(false);
      setRollingDie(null);
      if (die === 6) buzz(35);

      const movable = movablePieces(board, board.turn, die);
      if (movable.length === 0) {
        setBoard({
          ...board,
          last_die: die,
          rolls: board.rolls + 1,
          turn: board.turn === "player1" ? "player2" : "player1",
        });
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
  }, [board, rolling, buzz, applyMove]);

  const pick = useCallback(
    (id: PieceId) => {
      if (!board || pendingDie === null) return;
      applyMove(board, id, pendingDie);
    },
    [board, pendingDie, applyMove],
  );

  const chooseReward = useCallback(
    (type: RewardExperienceType) => {
      if (!board || !board.winner || board.winner_reward_claimed || !session) return;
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
    saveRewardExperience(session.id, { type: rewardExperience, completed: true });
  }, [session, rewardExperience]);

  const restart = useCallback(() => {
    if (!session) return;
    setBoard(createBoardState(session.id));
    setRolling(false);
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
          <h1 className="sr-only">لوحة الثنائي — AFTER HOURS</h1>
          <EmptyState
            emoji="Dices"
            title={t("no_session")}
            body={t("no_session_sub")}
            action={
              <AhButton className="mt-2" onClick={() => navigate({ to: "/night/setup" })}>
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
              createBoardState(session.id, resumeAsk?.directorMode ?? source === "director"),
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

  const turnPlayer = players[board.turn];
  const winnerPlayer = board.winner ? players[board.winner] : null;
  const selectable = board.awaiting_pick && pendingDie !== null ? movablePieces(board, board.turn, pendingDie) : [];

  return (
    <>
      <Screen>
        <GameHeader
          title={t("mode_couple_board")}
          exitLabel={t("board_exit")}
          onExit={() => setConfirmExit(true)}
        />

        <div className="space-y-4">
          <TurnHud players={players} pieces={board.pieces} turn={board.turn} />

          <BoardGrid
            players={players}
            pieces={board.pieces}
            turn={board.turn}
            selectable={selectable}
            onPick={pick}
          />


          {board.pendingMiniGame?.type === "know_me" ? (
            <Panel className="animate-rise space-y-3 text-center">
              <Brain className="mx-auto size-8 text-primary" aria-hidden />
              <p className="text-base font-bold">{t("know_me_board_cta_title")}</p>
              <p className="text-sm text-muted-foreground">{t("know_me_board_cta_body")}</p>
              <AhButton
                block
                onClick={() =>
                  navigate({
                    to: "/night/know-me",
                    search: { source: "board", returnTo: "/night", player: null },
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
              <p className="text-sm text-muted-foreground">{t("dare_board_cta_body")}</p>
              <AhButton
                block
                onClick={() =>
                  navigate({
                    to: "/night/dare",
                    search: { source: "board", returnTo: "/night", player: null },
                  })
                }
              >
                {t("dare_board_cta_button")}
              </AhButton>
            </Panel>
          ) : (
            <Panel className="flex items-center gap-4 p-4">
              <Dice3D
                value={rollingDie ?? board.last_die}
                rolling={rolling}
                disabled={!!board.winner || board.awaiting_pick}
                onRoll={roll}
                label={t("board_roll")}
              />
              <div className="min-w-0 flex-1 space-y-1">
                {board.winner ? (
                  <p className="flex items-center gap-2 text-sm font-bold text-coral-strong">
                    <Trophy className="size-4" /> كسبت الجولة — {winnerPlayer?.name}
                  </p>
                ) : (
                  <>
                    <p className="text-sm font-bold">
                      {t("board_turn_of")} <AppIcon name={turnPlayer.emoji} className="inline size-4" /> {turnPlayer.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {board.awaiting_pick ? t("board_pick_piece") : t("board_roll_hint")}
                    </p>
                  </>
                )}
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {t("board_rolls")}: {board.rolls} · {t("board_goal")}: {BOARD_SIZE}
                </p>
              </div>
            </Panel>
          )}

          {board.winner ? (
            <Panel className="animate-rise space-y-5 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-coral/12 text-coral-strong">
                <Trophy className="size-7" />
              </div>
              <div>
                <p className="text-xl font-black">كسبت الجولة</p>
                <p className="mt-1 text-sm text-muted-foreground">{winnerPlayer?.name} هو صاحب الاختيار</p>
              </div>

              {!board.winner_reward_claimed ? (
                <RewardExperienceChoice selected={rewardExperience} onSelect={chooseReward} />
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

          <div>
            <WalletBar wallet={wallets[board.turn]} compact />
          </div>
        </div>
      </Screen>

      <BoardEvent
        open={!!event}
        title={event?.title ?? ""}
        body={event?.body}
        reward={event?.reward}
        closeLabel={t("continue_game")}
        onClose={() => setEvent(null)}
      />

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
