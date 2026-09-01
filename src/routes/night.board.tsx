import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AhButton, ConfirmDialog, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { WalletBar } from "@/components/afterhours/game";
import {
  BoardEvent,
  BoardGrid,
  Dice,
  PiecePicker,
  RewardChoice,
  TurnHud,
} from "@/components/afterhours/board";
import {
  BOARD_SIZE,
  BOARD_STORAGE_KEY,
  NO_REWARD,
  addReward,
  createBoardState,
  movablePieces,
  movePiece,
  normalizeBoardState,
  rollDie,
  rollMysteryReward,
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
      { title: "Couple Board — AFTER HOURS" },
      { name: "description", content: "لعبة اللوحة الزوجية: نرد، قطعتان لكل لاعب، وخانات مفاجآت." },
      { property: "og:title", content: "Couple Board — AFTER HOURS" },
      { property: "og:description", content: "تقدّما على اللوحة وافتحا مفاجآت الطريق." },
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

function loadBoard(sessionId: string): BoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BOARD_STORAGE_KEY);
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
  const [pendingDie, setPendingDie] = useState<number | null>(null);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [resumeAsk, setResumeAsk] = useState<BoardState | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // The board itself is the source of truth for director-mode once it
  // exists (persists across the board→know-me/dare tile round-trip, which
  // re-navigates to /night/board without necessarily repeating
  // `source=director`) — the URL search param only decides it at creation.
  const isDirector = board?.directorMode ?? source === "director";

  // Restore or create the board for the current session.
  useEffect(() => {
    if (!hydrated || !session || board) return;
    const saved = loadBoard(session.id);
    if (saved && !saved.winner && saved.rolls > 0) setResumeAsk(saved);
    else setBoard(saved ?? createBoardState(session.id, source === "director"));
  }, [hydrated, session?.id]);

  // Persist on every change (resume works after reload).
  useEffect(() => {
    if (!board) return;
    try {
      window.localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(board));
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
      setBoard(outcome.state);
      setPendingDie(null);
      payout(slot, outcome.reward);

      if (outcome.won) {
        buzz(60);
        if (isDirector) {
          // Director owns its own round counter and the Game Night winner
          // is decided once at the end from cumulative Love Points (#33/#34)
          // — a single Board round must never set the session-level winner
          // or advance game_sessions.current_round.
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
      // A pending mini-game gets its own CTA panel below, not the generic event sheet.
      if (!outcome.requiresMiniGame && (outcome.won || hasReward || body)) {
        setEvent({
          title: outcome.won ? t("board_winner_title") : t("board_event_title"),
          body: body || undefined,
          reward: hasReward ? outcome.reward : undefined,
        });
      }
    },
    [payout, setWinner, buzz, session, bumpRound, t, isDirector],
  );

  const roll = useCallback(() => {
    if (!board || board.winner || rolling || board.awaiting_pick) return;
    setRolling(true);
    buzz(15);
    const t1 = setTimeout(() => {
      setRolling(false);
      const die = rollDie();
      const movable = movablePieces(board, board.turn);
      if (movable.length === 0) {
        setBoard({
          ...board,
          last_die: die,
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
    }, 600);
    timers.current.push(t1);
  }, [board, rolling, buzz, applyMove]);

  const pick = useCallback(
    (id: PieceId) => {
      if (!board || pendingDie === null) return;
      applyMove(board, id, pendingDie);
    },
    [board, pendingDie, applyMove],
  );

  const claimReward = useCallback(
    (type: WinnerRewardType) => {
      if (!board || !board.winner || board.winner_reward_claimed) return;
      let reward: BoardReward = NO_REWARD;
      let label = t(`reward_${type}`);
      if (type === "scratch") reward = addReward(NO_REWARD, { scratch_tokens: 1 });
      else if (type === "command") reward = addReward(NO_REWARD, { command_tokens: 1 });
      else {
        const mystery = rollMysteryReward();
        reward = mystery.reward;
        label = t(mystery.key);
      }
      payout(board.winner, reward);
      setBoard({ ...board, winner_reward_claimed: true, winner_reward_type: type });
      buzz(30);
      setEvent({ title: t("board_reward_title"), body: label, reward });
    },
    [board, payout, buzz, t],
  );

  const restart = useCallback(() => {
    if (!session) return;
    setBoard(createBoardState(session.id));
    setPendingDie(null);
    setEvent(null);
    setResumeAsk(null);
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
          <EmptyState
            emoji="🎲"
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
          }}
        />
      </>
    );
  }

  const turnPlayer = players[board.turn];
  const winnerPlayer = board.winner ? players[board.winner] : null;
  const selectable = board.awaiting_pick ? movablePieces(board, board.turn) : [];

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

          {board.awaiting_pick && !board.winner && !board.pendingMiniGame ? (
            <PiecePicker pieces={board.pieces[board.turn]} selectable={selectable} onPick={pick} />
          ) : null}

          {board.pendingMiniGame?.type === "know_me" ? (
            <Panel className="animate-rise space-y-3 text-center">
              <div className="text-3xl">🧠</div>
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
              <div className="text-3xl">🔥</div>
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
              <Dice
                value={board.last_die}
                rolling={rolling}
                disabled={!!board.winner || board.awaiting_pick}
                onRoll={roll}
                label={t("board_roll")}
              />
              <div className="min-w-0 flex-1 space-y-1">
                {board.winner ? (
                  <p className="text-sm font-bold text-gold">
                    🏆 {t("board_winner_title")} — {winnerPlayer?.name}
                  </p>
                ) : (
                  <>
                    <p className="text-sm font-bold">
                      {t("board_turn_of")} {turnPlayer.emoji} {turnPlayer.name}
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
            <Panel className="animate-rise space-y-3 text-center">
              <div className="text-3xl">🏆</div>
              <p className="text-base font-bold">
                {winnerPlayer?.name} {t("board_won_suffix")}
              </p>
              <RewardChoice
                claimed={board.winner_reward_claimed}
                claimedType={board.winner_reward_type}
                onClaim={claimReward}
              />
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
