import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { Panel, Pill, AhButton } from "./base";
import { PlayerBadge } from "./game";
import { BOARD, BOARD_COLS, tileToCell, type BoardReward, type TileKind } from "@/lib/game/board";
import { PLAYER_COLOR_CLASS } from "@/lib/game/constants";
import type { Player, PlayerSlot } from "@/lib/game/types";

const KIND_TONE: Record<TileKind, string> = {
  start: "bg-muted text-foreground",
  normal: "bg-surface/40 text-muted-foreground",
  heart: "bg-primary/15 text-primary",
  question: "bg-champagne/15 text-champagne",
  dare: "bg-level-hot/20 text-foreground",
  scratch: "bg-secondary/40 text-foreground",
  crown: "bg-primary/25 text-primary",
  forward: "bg-success/15 text-success",
  back: "bg-destructive/15 text-destructive",
  safe: "bg-muted text-muted-foreground",
  finish: "bg-gold text-primary-foreground",
};

/* ------------------------------------------------------------------ Board */

export function BoardGrid({
  positions,
  players,
  turn,
}: {
  positions: Record<PlayerSlot, number>;
  players: Record<PlayerSlot, Player>;
  turn: PlayerSlot;
}) {
  return (
    <div
      dir="ltr"
      className="grid gap-1.5"
      style={{ gridTemplateColumns: `repeat(${BOARD_COLS}, minmax(0, 1fr))` }}
      role="grid"
      aria-label="Couple Board"
    >
      {BOARD.map((tile) => {
        const { row, col } = tileToCell(tile.index);
        const here = (["player1", "player2"] as PlayerSlot[]).filter(
          (s) => positions[s] === tile.index,
        );
        return (
          <div
            key={tile.index}
            role="gridcell"
            style={{ gridRow: row + 1, gridColumn: col + 1 }}
            className={cn(
              "relative aspect-square rounded-xl border border-border/70 text-[10px] font-bold",
              "flex items-center justify-center",
              KIND_TONE[tile.kind],
            )}
          >
            <span aria-hidden className="opacity-80">
              {tile.emoji}
            </span>
            <span className="absolute start-1 top-0.5 text-[8px] font-semibold opacity-50 tabular-nums">
              {tile.index}
            </span>
            {here.length > 0 ? (
              <div className="absolute inset-0 flex items-center justify-center gap-0.5">
                {here.map((s) => (
                  <span
                    key={s}
                    aria-label={players[s].name}
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full text-[10px] ring-2 ring-background transition-all",
                      PLAYER_COLOR_CLASS[players[s].color],
                      turn === s && "shadow-gold ring-primary/70",
                    )}
                  >
                    {players[s].emoji}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------- Dice */

export function Dice({
  value,
  rolling,
  disabled,
  onRoll,
  label,
}: {
  value: number | null;
  rolling: boolean;
  disabled?: boolean;
  onRoll: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={disabled || rolling}
      aria-label={label}
      className={cn(
        "surface-card flex size-20 shrink-0 items-center justify-center rounded-3xl text-3xl font-black press active:press-active disabled:opacity-50",
        rolling && "animate-pulse-soft",
        !disabled && "shadow-gold ring-1 ring-primary/40",
      )}
    >
      {rolling ? "🎲" : (value ?? "🎲")}
    </button>
  );
}

/* -------------------------------------------------------------- Turn HUD */

export function TurnHud({
  players,
  positions,
  turn,
}: {
  players: Record<PlayerSlot, Player>;
  positions: Record<PlayerSlot, number>;
  turn: PlayerSlot;
}) {
  const { t } = useI18n();
  return (
    <Panel className="flex items-center justify-between gap-3 p-4">
      {(["player1", "player2"] as PlayerSlot[]).map((s) => (
        <div
          key={s}
          className={cn(
            "flex flex-1 items-center gap-2 rounded-2xl p-2",
            turn === s ? "bg-primary/10 ring-1 ring-primary/40" : "opacity-70",
          )}
        >
          <PlayerBadge player={players[s]} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold">{players[s].name}</p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {t("board_tile")} {positions[s]}
            </p>
          </div>
        </div>
      ))}
    </Panel>
  );
}

/* ------------------------------------------------------------ Event sheet */

export function RewardLine({ reward }: { reward: BoardReward }) {
  const { t } = useI18n();
  const items = [
    { emoji: "❤️", n: reward.love_points, k: "love_points" },
    { emoji: "🎴", n: reward.scratch_tokens, k: "scratch_tokens" },
    { emoji: "👑", n: reward.command_tokens, k: "command_tokens" },
    { emoji: "🔥", n: reward.fire_tokens, k: "fire_tokens" },
  ].filter((i) => i.n > 0);
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Pill key={i.k} tone="gold">
          {i.emoji} +{i.n} {t(i.k)}
        </Pill>
      ))}
    </div>
  );
}

export function BoardEvent({
  open,
  title,
  body,
  reward,
  onClose,
  closeLabel,
}: {
  open: boolean;
  title: string;
  body?: string | undefined;
  reward?: BoardReward | undefined;
  onClose: () => void;
  closeLabel: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 p-4 backdrop-blur-sm">
      <Panel className="animate-rise w-full max-w-md space-y-4">
        <h2 className="text-lg font-bold">{title}</h2>
        {body ? <p className="text-sm leading-relaxed text-muted-foreground">{body}</p> : null}
        {reward ? <RewardLine reward={reward} /> : null}
        <AhButton block onClick={onClose}>
          {closeLabel}
        </AhButton>
      </Panel>
    </div>
  );
}
