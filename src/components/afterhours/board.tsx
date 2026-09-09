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
  Home as HomeIcon,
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
  BOARD_SIZE,
  HOME,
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
  start: "border-plum bg-plum text-primary-foreground",
  normal: "border-plum/12 bg-ivory text-plum/25",
  heart: "border-berry/45 bg-berry/12 text-berry",
  question: "border-plum/35 bg-plum/10 text-plum",
  dare: "border-coral/55 bg-coral/14 text-coral-strong",
  fire: "border-coral-strong bg-coral text-primary-foreground",
  scratch: "border-plum/30 bg-cream text-plum",
  crown: "border-plum-strong bg-plum text-primary-foreground",
  lucky: "border-coral/55 bg-coral/20 text-coral-strong",
  swap: "border-berry/45 bg-berry/18 text-berry-strong",
  forward: "border-success/40 bg-success/12 text-success",
  back: "border-destructive/40 bg-destructive/12 text-destructive",
  safe: "border-border bg-muted text-muted-foreground",
  finish: "border-coral-strong bg-coral text-primary-foreground",
};

const SLOTS: PlayerSlot[] = ["player1", "player2"];

interface OnBoardPiece {
  slot: PlayerSlot;
  piece: Piece;
}

function playerProgress(pieces: Piece[]) {
  const total = pieces.reduce((sum, piece) => {
    if (piece.position === HOME) return sum;
    if (piece.position >= BOARD_SIZE) return sum + BOARD_SIZE;
    return sum + piece.position;
  }, 0);
  return Math.round((total / (BOARD_SIZE * pieces.length)) * 100);
}

function PlayerYard({
  slot,
  player,
  pieces,
  active,
}: {
  slot: PlayerSlot;
  player: Player;
  pieces: Piece[];
  active: boolean;
}) {
  const finished = pieces.filter((piece) => piece.position >= BOARD_SIZE).length;
  const waiting = pieces.filter((piece) => piece.position === HOME).length;
  const progress = playerProgress(pieces);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl border-2 bg-surface p-3 transition-all",
        active ? "border-coral shadow-accent" : "border-border opacity-80",
      )}
    >
      <div className="flex items-center gap-2">
        <PlayerBadge player={player} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-black">{player.name}</p>
            {active ? (
              <span className="rounded-full bg-coral px-2 py-0.5 text-[10px] font-black text-primary-foreground">
                دورك
              </span>
            ) : null}
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-coral transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {pieces.map((piece) => {
          const atHome = piece.position === HOME;
          const done = piece.position >= BOARD_SIZE;
          return (
            <div
              key={`${slot}-${piece.id}`}
              className={cn(
                "flex items-center justify-between rounded-2xl border px-2.5 py-2",
                done ? "border-success/35 bg-success/10" : "border-border bg-muted/45",
              )}
            >
              <span
                className={cn(
                  "grid size-7 place-items-center rounded-full border-2 border-background text-[10px] font-black shadow-elegant",
                  PLAYER_COLOR_CLASS[player.color],
                )}
              >
                {piece.id.toUpperCase()}
              </span>
              <span className="text-[10px] font-bold text-muted-foreground">
                {done ? "وصل" : atHome ? "البيت" : `خانة ${piece.position}`}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{waiting > 0 ? `${waiting} في البيت` : "الكل على الطريق"}</span>
        <span>{finished}/4 وصلوا</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Board */

const LUDO_TRACK = [
  ...Array.from({ length: 10 }, (_, col) => ({ row: 0, col })),
  ...Array.from({ length: 9 }, (_, index) => ({ row: index + 1, col: 9 })),
  ...Array.from({ length: 9 }, (_, index) => ({ row: 9, col: 8 - index })),
  ...Array.from({ length: 8 }, (_, index) => ({ row: 8 - index, col: 0 })),
] as const;

function LudoPawn({
  label,
  tone,
  active = false,
}: {
  label: string;
  tone: string;
  active?: boolean;
}) {
  return (
    <span
      className={cn(
        "relative grid size-[clamp(1.35rem,7vw,2rem)] place-items-center rounded-full border-[3px] border-white/90 text-[9px] font-black text-white transition-all duration-500 ease-out",
        "shadow-[0_5px_8px_rgba(24,28,48,.3),inset_0_2px_2px_rgba(255,255,255,.48)]",
        "after:absolute after:-top-1 after:size-2 after:rounded-full after:bg-white/75",
        tone,
        active && "animate-hop ring-2 ring-gold ring-offset-1 ring-offset-white",
      )}
    >
      {label}
    </span>
  );
}

function LudoYard({
  player,
  pieces,
  slot,
  active,
  selectable,
  onPick,
}: {
  player: Player;
  pieces: Piece[];
  slot: PlayerSlot;
  active: boolean;
  selectable: PieceId[];
  onPick: ((id: PieceId) => void) | undefined;
}) {
  const husband = slot === "player1";
  const tone = husband ? "bg-[#1769d2]" : "bg-[#a80d37]";
  return (
    <div
      className={cn(
        "relative col-span-4 row-span-4 overflow-hidden rounded-[1.4rem] border-[3px] p-2",
        husband
          ? "border-[#1769d2]/70 bg-[#e8f2ff]"
          : "border-[#a80d37]/65 bg-[#fff0f4]",
        active && "ring-2 ring-gold ring-offset-2 ring-offset-[#fffaf3]",
      )}
    >
      <div className="absolute inset-2 rounded-[1rem] border-2 border-white/90 bg-white/65 shadow-inner" />
      <div className="relative grid h-full grid-cols-2 place-items-center gap-2">
        {pieces.map((piece) => (
          <div
            key={piece.id}
            className="grid aspect-square w-full max-w-12 place-items-center rounded-full border-2 border-dashed border-current/20 bg-white/80"
          >
            {piece.position === HOME ? (
              <button
                type="button"
                disabled={!selectable.includes(piece.id) || !onPick}
                onClick={() => onPick?.(piece.id)}
                aria-label={`اختيار قطعة ${piece.id.toUpperCase()} من بيت ${player.name}`}
                className="grid place-items-center disabled:cursor-default"
              >
                <LudoPawn
                  label={piece.id.toUpperCase()}
                  tone={tone}
                  active={active && selectable.includes(piece.id)}
                />
              </button>
            ) : (
              <span className="size-2 rounded-full bg-current opacity-15" />
            )}
          </div>
        ))}
      </div>
      <span className={cn("absolute inset-x-0 bottom-1 text-center text-[9px] font-black", husband ? "text-[#1769d2]" : "text-[#a80d37]")}>
        بيت {player.name}
      </span>
    </div>
  );
}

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
  const trackByCell = new Map(LUDO_TRACK.map((cell, index) => [`${cell.row}-${cell.col}`, index]));
  const playerTone: Record<PlayerSlot, string> = {
    player1: "bg-[#1769d2]",
    player2: "bg-[#a80d37]",
  };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-[2rem] border border-slate-300/80 bg-[#fffaf3] p-3 shadow-[0_18px_45px_rgba(30,45,80,.16)]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] font-black text-[#1769d2]">
            <HomeIcon className="size-4" />
            {players.player1.name}
          </div>
          <div className="rounded-full border border-gold/35 bg-gold/10 px-3 py-1 text-[10px] font-black text-plum">
            لودو لشخصين
          </div>
          <div className="flex items-center gap-2 text-[11px] font-black text-[#a80d37]">
            {players.player2.name}
            <HomeIcon className="size-4" />
          </div>
        </div>

        <div
          dir="ltr"
          className="relative mx-auto grid aspect-square w-full max-w-[29rem] grid-cols-10 grid-rows-10 gap-[3px] rounded-[1.75rem] bg-[#dce6f3] p-[5px] shadow-[inset_0_2px_9px_rgba(24,45,75,.18)]"
          role="grid"
          aria-label="رقعة لودو لشخصين"
        >
          <div className="col-start-2 col-span-4 row-start-2 row-span-4">
            <LudoYard player={players.player1} pieces={pieces.player1} slot="player1" active={turn === "player1"} selectable={selectable} onPick={onPick} />
          </div>
          <div className="col-start-6 col-span-4 row-start-6 row-span-4">
            <LudoYard player={players.player2} pieces={pieces.player2} slot="player2" active={turn === "player2"} selectable={selectable} onPick={onPick} />
          </div>

          <div className="col-start-5 col-span-2 row-start-5 row-span-2 z-[1] grid place-items-center rotate-45 rounded-2xl border-[3px] border-white bg-gradient-to-br from-[#1769d2] via-[#f5bd37] to-[#a80d37] shadow-lg">
            <Heart className="-rotate-45 size-7 fill-white text-white drop-shadow" />
          </div>

          {Array.from({ length: 100 }, (_, cellIndex) => {
            const row = Math.floor(cellIndex / 10);
            const col = cellIndex % 10;
            const trackIndex = trackByCell.get(`${row}-${col}`);
            if (trackIndex === undefined) return null;
            const tile = BOARD[trackIndex]!;
            const Icon = KIND_ICON[tile.kind];
            const here: OnBoardPiece[] = SLOTS.flatMap((slot) =>
              pieces[slot]
                .filter((piece) => piece.position === tile.index)
                .map((piece) => ({ slot, piece })),
            );
            const isStart = tile.index === 0;
            const isFinish = tile.index === BOARD_SIZE;

            return (
              <div
                key={tile.index}
                role="gridcell"
                style={{ gridRow: row + 1, gridColumn: col + 1 }}
                className={cn(
                  "relative grid place-items-center rounded-[8px] border bg-white shadow-[inset_0_1px_0_rgba(255,255,255,.8),0_1px_3px_rgba(30,45,80,.1)]",
                  isStart && "border-[#1769d2] bg-[#1769d2] text-white",
                  isFinish && "border-[#a80d37] bg-[#a80d37] text-white",
                  !isStart && !isFinish && KIND_TONE[tile.kind],
                )}
              >
                <Icon className={cn("size-[42%]", tile.kind === "normal" && "size-1.5 fill-current opacity-25")} />
                <span className="absolute left-1 top-0.5 text-[6px] font-black opacity-40">{tile.index + 1}</span>
                {here.length > 0 ? (
                  <div className="absolute inset-0 z-10 flex items-center justify-center -space-x-1">
                    {here.map(({ slot, piece }) => {
                      const pickable = slot === turn && selectable.includes(piece.id) && Boolean(onPick);
                      return (
                        <button
                          key={`${slot}-${piece.id}`}
                          type="button"
                          disabled={!pickable}
                          onClick={pickable ? () => onPick?.(piece.id) : undefined}
                          aria-label={`${players[slot].name} — ${piece.id.toUpperCase()}`}
                          className={cn(pickable && "cursor-pointer")}
                        >
                          <LudoPawn label={piece.id.toUpperCase()} tone={playerTone[slot]} active={pickable} />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div className="pointer-events-none col-start-5 col-span-2 row-start-2 row-span-3 rounded-xl bg-gradient-to-b from-[#1769d2]/18 to-transparent" />
          <div className="pointer-events-none col-start-5 col-span-2 row-start-7 row-span-3 rounded-xl bg-gradient-to-t from-[#a80d37]/18 to-transparent" />
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {SLOTS.map((slot) => {
            const finished = pieces[slot].filter((piece) => piece.position >= BOARD_SIZE).length;
            const husband = slot === "player1";
            return (
              <div
                key={slot}
                className={cn(
                  "flex items-center justify-between rounded-2xl border px-3 py-2 text-xs font-bold",
                  husband ? "border-[#1769d2]/25 bg-[#1769d2]/8 text-[#1769d2]" : "border-[#a80d37]/25 bg-[#a80d37]/8 text-[#a80d37]",
                )}
              >
                <span>{players[slot].name}</span>
                <span>{finished}/4 في النهاية</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border bg-surface px-3 py-2 text-[10px] font-bold text-muted-foreground">
        <span className="inline-flex items-center gap-1"><Shield className="size-3.5" /> آمنة</span>
        <span className="inline-flex items-center gap-1"><Heart className="size-3.5" /> حب</span>
        <span className="inline-flex items-center gap-1"><Sparkles className="size-3.5" /> مفاجأة</span>
        <span className="inline-flex items-center gap-1"><Target className="size-3.5" /> تحدي</span>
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
        "group relative grid size-28 shrink-0 place-items-center rounded-[2rem] border-2 border-plum/20 bg-surface p-3 shadow-[0_10px_0_rgba(72,20,51,0.10),0_14px_24px_rgba(72,20,51,0.12)] press active:translate-y-1 active:shadow-[0_5px_0_rgba(72,20,51,0.10)] disabled:opacity-50",
        !disabled && !rolling && "border-coral shadow-accent",
        rolling && "animate-dice-roll",
      )}
    >
      <span className="absolute -top-2 rounded-full border border-coral/30 bg-cream px-2.5 py-1 text-[9px] font-black text-coral-strong shadow-sm">
        {rolling ? "بيتقلب…" : "ارمي"}
      </span>
      {value === null && !rolling ? (
        <span className="text-3xl font-black text-plum">?</span>
      ) : (
        <span dir="ltr" className="grid size-full grid-cols-3 grid-rows-3 gap-0.5 rounded-2xl bg-ivory p-2 shadow-inner">
          {Array.from({ length: 9 }, (_, i) => {
            const on = pips.some(([r, c]) => r * 3 + c === i);
            return (
              <span key={i} className="grid place-items-center">
                {on ? <span className="size-3 rounded-full bg-plum shadow-sm" /> : null}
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
  const active = players[turn];
  return (
    <div className="rounded-3xl border-2 border-coral bg-coral/8 p-3 shadow-accent">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <PlayerBadge player={active} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-muted-foreground">الدور دلوقتي على</p>
            <p className="truncate text-base font-black">{active.name}</p>
          </div>
        </div>
        <span className="rounded-full bg-coral px-3 py-1 text-[11px] font-black text-primary-foreground">
          {t("board_turn_badge")}
        </span>
      </div>
      <p className="mt-2 truncate text-[10px] text-muted-foreground tabular-nums">
        {pieces[turn].map((piece) => `${piece.id.toUpperCase()}: ${pieceLabel(piece, t)}`).join(" · ")}
      </p>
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
    <Panel className="animate-rise space-y-3 border-2 border-coral/30 p-4">
      <div className="text-center">
        <p className="text-base font-black">اختار القطعة اللي هتتحرك</p>
        <p className="mt-1 text-xs text-muted-foreground">القطعة المتاحة بتنط على اللوحة عشان تلاقيها بسرعة.</p>
      </div>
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
            قطعة {p.id.toUpperCase()} · {pieceLabel(p, t)}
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
        <p className="text-caption">{claimed ? t("board_reward_claimed") : t("board_reward_sub")}</p>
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
