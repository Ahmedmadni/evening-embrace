import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { Panel, Pill, AhButton } from "./base";
import { PlayerBadge } from "./game";
import {
  BOARD,
  BOARD_COLS,
  BOARD_SIZE,
  HOME,
  tileToCell,
  WINNER_REWARDS,
  type BoardReward,
  type Piece,
  type PieceId,
  type TileKind,
  type WinnerRewardType,
} from "@/lib/game/board";
import { PLAYER_COLOR_CLASS } from "@/lib/game/constants";
import type { Player, PlayerSlot } from "@/lib/game/types";

const KIND_TONE: Record<TileKind, string> = {
  start: "bg-muted text-foreground",
  normal: "bg-surface/40 text-muted-foreground",
  heart: "bg-primary/15 text-primary",
  question: "bg-champagne/15 text-champagne",
  dare: "bg-level-hot/20 text-foreground",
  fire: "bg-level-hot/25 text-foreground",
  scratch: "bg-secondary/40 text-foreground",
  crown: "bg-primary/25 text-primary",
  lucky: "bg-champagne/25 text-champagne",
  swap: "bg-level-after/25 text-foreground",
  forward: "bg-success/15 text-success",
  back: "bg-destructive/15 text-destructive",
  safe: "bg-muted text-muted-foreground",
  finish: "bg-gold text-primary-foreground",
};

const SLOTS: PlayerSlot[] = ["player1", "player2"];

interface OnBoardPiece {
  slot: PlayerSlot;
  piece: Piece;
}

/* ------------------------------------------------------------------ Board */

export function BoardGrid({
  pieces,
  players,
  turn,
  selectable = [],
  onPick,
}: {
  pieces: Record<PlayerSlot, Piece[]>;
  players: Record<PlayerSlot, Player>;
  turn: PlayerSlot;
  selectable?: PieceId[];
  onPick?: (id: PieceId) => void;
}) {
  return (
    <div
      dir="ltr"
      className="grid gap-1"
      style={{ gridTemplateColumns: `repeat(${BOARD_COLS}, minmax(0, 1fr))` }}
      role="grid"
      aria-label="Couple Board"
    >
      {BOARD.map((tile) => {
        const { row, col } = tileToCell(tile.index);
        const here: OnBoardPiece[] = SLOTS.flatMap((slot) =>
          pieces[slot]
            .filter((p) => p.position === tile.index)
            .map((piece) => ({ slot, piece })),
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
                {here.map(({ slot, piece }) => {
                  const pickable =
                    slot === turn && selectable.includes(piece.id) && Boolean(onPick);
                  return (
                    <button
                      key={`${slot}-${piece.id}`}
                      type="button"
                      disabled={!pickable}
                      onClick={pickable ? () => onPick?.(piece.id) : undefined}
                      aria-label={`${players[slot].name} — ${piece.id.toUpperCase()}`}
                      className={cn(
                        "flex size-5 items-center justify-center rounded-full text-[9px] ring-2 ring-background transition-all",
                        PLAYER_COLOR_CLASS[players[slot].color],
                        turn === slot && "shadow-gold ring-primary/70",
                        pickable && "animate-pulse-soft ring-primary",
                      )}
                    >
                      {players[slot].emoji}
                    </button>
                  );
                })}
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

function pieceLabel(p: Piece, t: (k: string) => string) {
  if (p.position === HOME) return t("board_home");
  if (p.position >= BOARD_SIZE) return t("board_finished");
  return `${t("board_tile")} ${p.position}`;
}

export function TurnHud({
  players,
  pieces,
  turn,
}: {
  players: Record<PlayerSlot, Player>;
  pieces: Record<PlayerSlot, Piece[]>;
  turn: PlayerSlot;
}) {
  const { t } = useI18n();
  return (
    <Panel className="flex items-stretch justify-between gap-3 p-4">
      {SLOTS.map((s) => (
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
            {pieces[s].map((p) => (
              <p key={p.id} className="text-[11px] text-muted-foreground tabular-nums">
                {p.id.toUpperCase()}: {pieceLabel(p, t)}
              </p>
            ))}
          </div>
        </div>
      ))}
    </Panel>
  );
}

/* --------------------------------------------------------- Piece picker */

export function PiecePicker({
  pieces,
  selectable,
  onPick,
}: {
  pieces: Piece[];
  selectable: PieceId[];
  onPick: (id: PieceId) => void;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 p-4">
      <p className="text-sm font-bold">{t("board_pick_piece")}</p>
      <div className="grid grid-cols-2 gap-2">
        {pieces.map((p) => (
          <AhButton
            key={p.id}
            variant={selectable.includes(p.id) ? "primary" : "outline"}
            size="md"
            block
            disabled={!selectable.includes(p.id)}
            onClick={() => onPick(p.id)}
          >
            {p.id.toUpperCase()} · {pieceLabel(p, t)}
          </AhButton>
        ))}
      </div>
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

/* --------------------------------------------------------- Winner reward */

export function RewardChoice({
  claimed,
  claimedType,
  onClaim,
}: {
  claimed: boolean;
  claimedType: WinnerRewardType | null;
  onClaim: (type: WinnerRewardType) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold">{t("board_reward_title")}</p>
      <p className="text-xs text-muted-foreground">
        {claimed ? t("board_reward_claimed") : t("board_reward_sub")}
      </p>
      <div className="grid gap-2">
        {WINNER_REWARDS.map((r) => (
          <AhButton
            key={r.type}
            variant={claimedType === r.type ? "primary" : "outline"}
            size="md"
            block
            disabled={claimed}
            onClick={() => onClaim(r.type)}
          >
            {r.emoji} {t(`reward_${r.type}`)}
          </AhButton>
        ))}
      </div>
    </div>
  );
}
