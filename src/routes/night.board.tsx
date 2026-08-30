import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AhButton, ConfirmDialog, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { WalletBar } from "@/components/afterhours/game";
import { BoardEvent, BoardGrid, Dice, RewardLine, TurnHud } from "@/components/afterhours/board";
import {
  BOARD_SIZE,
  BOARD_STORAGE_KEY,
  WINNER_REWARD,
  createBoardState,
  grantsExtraTurn,
  other,
  resolveMove,
  rollDie,
  type BoardReward,
  type BoardState,
} from "@/lib/game/board";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot } from "@/lib/game/types";

export const Route = createFileRoute("/night/board")({
  head: () => ({
    meta: [
      { title: "Couple Board — AFTER HOURS" },
      { name: "description", content: "لعبة اللوحة الزوجية: نرد، خانات مفاجآت، ونقاط." },
      { property: "og:title", content: "Couple Board — AFTER HOURS" },
      { property: "og:description", content: "تقدّما على اللوحة وافتحا مفاجآت الطريق." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CoupleBoardRoute,
});

interface EventInfo {
  titleKey: string;
  body?: string | undefined;
  reward?: BoardReward | undefined;
}

function loadBoard(sessionId: string): BoardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BOARD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BoardState;
    return parsed.session_id === sessionId ? parsed : null;
  } catch {
    return null;
  }
}

function CoupleBoardRoute() {
  const { state, hydrated, grantCurrency, addPoints, bumpRound, setWinner, completeSession } =
    useStore();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { session, players, wallets, settings } = state;

  const [board, setBoard] = useState<BoardState | null>(null);
  const [rolling, setRolling] = useState(false);
  const [event, setEvent] = useState<EventInfo | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Restore or create the board for the current session.
  useEffect(() => {
    if (!hydrated || !session) return;
    setBoard(loadBoard(session.id) ?? createBoardState(session.id));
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

  const roll = useCallback(() => {
    if (!board || board.winner || rolling) return;
    setRolling(true);
    buzz(15);
    const slot: PlayerSlot = board.turn;
    const die = rollDie();
    const t1 = setTimeout(() => {
      const opp = other(slot);
      const result = resolveMove(board.positions[slot], board.positions[opp], die);
      const rolls = board.rolls + 1;

      setBoard({
        ...board,
        last_die: die,
        rolls,
        positions: { ...board.positions, [slot]: result.position, [opp]: result.opponentPosition },
        turn: result.won || grantsExtraTurn(die) ? slot : opp,
        winner: result.won ? slot : null,
      });
      setRolling(false);

      // Wallet + score integration.
      const gained =
        result.reward.love_points +
        (result.won ? WINNER_REWARD.love_points : 0);
      if (gained > 0) addPoints(slot, gained);
      grantCurrency(slot, {
        scratch_tokens: result.reward.scratch_tokens,
        command_tokens: result.reward.command_tokens,
        fire_tokens: result.reward.fire_tokens,
      });
      if (result.won) {
        grantCurrency(slot, {
          scratch_tokens: WINNER_REWARD.scratch_tokens,
          command_tokens: WINNER_REWARD.command_tokens,
        });
        setWinner(slot);
        buzz(60);
      }
      if (session) {
        bumpRound(Math.min(session.total_rounds || rolls, Math.ceil(rolls / 2)));
      }

      const parts: string[] = [];
      if (result.collided) parts.push(t("board_collision_msg"));
      if (grantsExtraTurn(die) && !result.won) parts.push(t("board_extra_turn"));
      const totalReward: BoardReward = result.won
        ? {
            love_points: result.reward.love_points + WINNER_REWARD.love_points,
            scratch_tokens: result.reward.scratch_tokens + WINNER_REWARD.scratch_tokens,
            command_tokens: result.reward.command_tokens + WINNER_REWARD.command_tokens,
            fire_tokens: result.reward.fire_tokens,
          }
        : result.reward;

      const hasReward = Object.values(totalReward).some((n) => n > 0);
      if (result.won || result.collided || hasReward || result.effect.kind === "back") {
        setEvent({
          titleKey: result.won ? "board_winner_title" : result.effect.messageKey,
          body: parts.join(" · ") || undefined,
          reward: hasReward ? totalReward : undefined,
        });
      }
    }, 550);
    timers.current.push(t1);
  }, [board, rolling, buzz, addPoints, grantCurrency, setWinner, bumpRound, session, t]);

  const restart = useCallback(() => {
    if (!session) return;
    setBoard(createBoardState(session.id));
    setEvent(null);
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

  if (!board) return <Screen><span aria-hidden /></Screen>;

  const turnPlayer = players[board.turn];
  const winnerPlayer = board.winner ? players[board.winner] : null;

  return (
    <>
      <Screen>
        <GameHeader
          title={t("mode_couple_board")}
          exitLabel={t("board_exit")}
          onExit={() => setConfirmExit(true)}
        />

        <div className="space-y-4">
          <TurnHud players={players} positions={board.positions} turn={board.turn} />

          <BoardGrid players={players} positions={board.positions} turn={board.turn} />

          <Panel className="flex items-center gap-4 p-4">
            <Dice
              value={board.last_die}
              rolling={rolling}
              disabled={!!board.winner}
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
                  <p className="text-xs text-muted-foreground">{t("board_roll_hint")}</p>
                </>
              )}
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {t("board_rolls")}: {board.rolls} · {t("board_goal")}: {BOARD_SIZE}
              </p>
            </div>
          </Panel>

          {board.winner ? (
            <Panel className="animate-rise space-y-3 text-center">
              <div className="text-3xl">🏆</div>
              <p className="text-base font-bold">
                {winnerPlayer?.name} {t("board_won_suffix")}
              </p>
              <div className="flex justify-center">
                <RewardLine reward={WINNER_REWARD} />
              </div>
              <div className="grid gap-2">
                <AhButton block onClick={restart}>
                  {t("board_play_again")}
                </AhButton>
                <AhButton variant="outline" size="md" block onClick={() => navigate({ to: "/night" })}>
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
        title={event ? t(event.titleKey) : ""}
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
        onConfirm={() => navigate({ to: "/night" })}
      />
    </>
  );
}
