import type { ComponentType } from "react";
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  Circle,
  Crown,
  Flag,
  Flame,
  Heart,
  HelpCircle,
  Layers,
  Repeat2,
  Shield,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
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

const KIND_ICON: Record<TileKind, ComponentType<{ className?: string }>> = {
  start: Flag,
  normal: Circle,
  heart: Heart,
  question: HelpCircle,
  dare: Target,
  fire: Flame,
  scratch: Layers,
  crown: Crown,
  lucky: Sparkles,
  swap: Repeat2,
  forward: ArrowRightToLine,
  back: ArrowLeftToLine,
  safe: Shield,
  finish: Trophy,
};

const KIND_TONE: Record<TileKind, string> = {
  start: "bg-primary text-primary-foreground border-primary",
  normal: "bg-surface text-muted-foreground/40",
  heart: "bg-berry/12 text-berry border-berry/35",
  question: "bg-plum/10 text-plum border-plum/30",
  dare: "bg-coral/14 text-coral-strong border-coral/40",
  fire: "bg-coral text-primary-foreground border-coral-strong",
  scratch: "bg-cream text-plum border-plum/25",
  crown: "bg-plum text-primary-foreground border-plum-strong",
  lucky: "bg-coral/20 text-coral-strong border-coral/45",
  swap: "bg-berry/18 text-berry-strong border-berry/40",
  forward: "bg-success/12 text-success border-success/35",
  back: "bg-destructive/12 text-destructive border-destructive/35",
  safe: "bg-muted text-muted-foreground border-border",
  finish: "bg-coral text-primary-foreground border-coral-strong",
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
    <div className="surface-card rounded-3xl border-2 p-3 shadow-elegant">
      <div
        dir="ltr"
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${BOARD_COLS}, minmax(0, 1fr))` }}
        role="grid"
        aria-label="Couple Board"
      >
        {BOARD.map((tile) => {
          const { row, col } = tileToCell(tile.index);
          const Icon = KIND_ICON[tile.kind];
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
                "relative aspect-square rounded-2xl border-2",
                "flex items-center justify-center",
                KIND_TONE[tile.kind],
              )}
            >
              <Icon
                className={cn(
                  "size-[45%]",
                  tile.kind === "normal" && "size-2 fill-current",
                )}
              />
              <span className="absolute start-1 top-0.5 text-[8px] font-bold opacity-45 tabular-nums">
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
                          "flex size-7 items-center justify-center rounded-full border-2 border-background text-[10px] font-black shadow-elegant press",
                          PLAYER_COLOR_CLASS[players[slot].color],
                          turn === slot && "ring-2 ring-coral",
                          pickable && "animate-hop ring-2 ring-coral",
                        )}
                      >
                        {piece.id.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------- Dice */

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
  6: [
    [0, 0],
    [0, 2],
    [1, 0],
    [1, 2],
    [2, 0],
    [2, 2],
  ],
};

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
  const pips = PIPS[value ?? 0] ?? [];
  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={disabled || rolling}
      aria-label={label}
      className={cn(
        "grid size-24 shrink-0 place-items-center rounded-3xl border-2 border-plum/25 bg-ivory p-3 shadow-elegant press active:press-active disabled:opacity-50",
        !disabled && !rolling && "border-coral shadow-accent",
        rolling && "animate-dice-roll",
      )}
    >
      {value === null && !rolling ? (
        <span className="text-sm font-bold text-muted-foreground">?</span>
      ) : (
        <span dir="ltr" className="grid size-full grid-cols-3 grid-rows-3 gap-0.5">
          {Array.from({ length: 9 }, (_, i) => {
            const on = pips.some(([r, c]) => r * 3 + c === i);
            return (
              <span key={i} className="grid place-items-center">
                {on ? <span className="size-2.5 rounded-full bg-plum" /> : null}
              </span>
            );
          })}
        </span>
      )}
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
    <div className="grid grid-cols-2 gap-2">
      {SLOTS.map((s) => (
        <div
          key={s}
          className={cn(
            "flex items-center gap-2 rounded-2xl border-2 p-3 press",
            turn === s
              ? "border-coral bg-coral/8 shadow-accent"
              : "border-border bg-surface opacity-70",
          )}
        >
          <PlayerBadge player={players[s]} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{players[s].name}</p>
            <p className="truncate text-[11px] text-muted-foreground tabular-nums">
              {pieces[s].map((p) => pieceLabel(p, t)).join(" · ")}
            </p>
          </div>
          {turn === s ? (
            <span className="rounded-full bg-coral px-2 py-0.5 text-[10px] font-bold text-primary-foreground">
              {t("board_turn_badge")}
            </span>
          ) : null}
        </div>
      ))}
    </div>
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
            variant={selectable.includes(p.id) ? "gold" : "outline"}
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
    { Icon: Heart, n: reward.love_points, k: "love_points" },
    { Icon: Layers, n: reward.scratch_tokens, k: "scratch_tokens" },
    { Icon: Crown, n: reward.command_tokens, k: "command_tokens" },
    { Icon: Flame, n: reward.fire_tokens, k: "fire_tokens" },
  ].filter((i) => i.n > 0);
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Pill key={i.k} tone="gold">
          <i.Icon className="me-1 inline size-3.5 align-[-2px]" />+{i.n} {t(i.k)}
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-plum-strong/45 p-4 backdrop-blur-sm">
      <Panel className="animate-rise w-full max-w-md space-y-4 rounded-3xl border-2">
        <h2 className="text-h3">{title}</h2>
        {body ? <p className="text-body text-muted-foreground">{body}</p> : null}
        {reward ? <RewardLine reward={reward} /> : null}
        <AhButton block onClick={onClose}>
          {closeLabel}
        </AhButton>
      </Panel>
    </div>
  );
}

/* --------------------------------------------------------- Winner reward */

const REWARD_ICON: Record<WinnerRewardType, ComponentType<{ className?: string }>> = {
  scratch: Layers,
  command: Crown,
  mystery: Sparkles,
};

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
    <div className="space-y-3 text-start">
      <div className="space-y-1 text-center">
        <p className="text-h3">{t("board_reward_title")}</p>
        <p className="text-caption">
          {claimed ? t("board_reward_claimed") : t("board_reward_sub")}
        </p>
      </div>
      <div className="grid gap-3">
        {WINNER_REWARDS.map((r) => {
          const Icon = REWARD_ICON[r.type];
          const active = claimedType === r.type;
          return (
            <button
              key={r.type}
              type="button"
              disabled={claimed}
              onClick={() => onClaim(r.type)}
              className={cn(
                "flex items-center gap-4 rounded-3xl border-2 p-4 text-start press active:press-active disabled:opacity-55",
                active
                  ? "border-coral bg-coral/10 shadow-accent"
                  : "border-plum/15 bg-surface hover:border-coral/60",
              )}
            >
              <span
                className={cn(
                  "grid size-14 shrink-0 place-items-center rounded-2xl border-2",
                  active
                    ? "border-coral-strong bg-coral text-primary-foreground"
                    : "border-plum/20 bg-cream text-plum",
                )}
              >
                <Icon className="size-7" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold">{t(`reward_${r.type}`)}</span>
                <span className="block text-caption">{t(`reward_${r.type}_desc`)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
