import { Heart, ShieldCheck } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
  HOME,
  LUDO_TRACK,
  QUICK_REWARD_STEPS,
  SAFE_TILES,
  tileToCell,
  type Piece,
  type PieceId,
} from "@/lib/game/board";
import type { Player, PlayerSlot } from "@/lib/game/types";

const SLOTS: PlayerSlot[] = ["player1", "player2"];

const TONE: Record<PlayerSlot, { solid: string; dark: string }> = {
  player1: { solid: "#0863c8", dark: "#033c82" },
  player2: { solid: "#c10750", dark: "#76052e" },
};

const HOME_SPOTS: Record<PlayerSlot, Record<PieceId, { row: number; col: number }>> = {
  player1: {
    a: { row: 2, col: 10 },
    b: { row: 2, col: 12 },
    c: { row: 4, col: 10 },
    d: { row: 4, col: 12 },
  },
  player2: {
    a: { row: 10, col: 2 },
    b: { row: 10, col: 4 },
    c: { row: 12, col: 2 },
    d: { row: 12, col: 4 },
  },
};

const HOME_LANES = [
  ...Array.from({ length: 5 }, (_, index) => ({ row: 7, col: 13 - index })),
  ...Array.from({ length: 5 }, (_, index) => ({ row: 7, col: index + 1 })),
];

const PLAYABLE_CELLS = Array.from(
  new Map([...LUDO_TRACK, ...HOME_LANES].map((cell) => [`${cell.row}-${cell.col}`, cell])).values(),
);

function pieceCell(slot: PlayerSlot, piece: Piece) {
  if (piece.position === HOME) return HOME_SPOTS[slot][piece.id];
  return tileToCell(piece.position, slot);
}

function stackOffset(pieces: Record<PlayerSlot, Piece[]>, slot: PlayerSlot, piece: Piece) {
  if (piece.position === HOME) return { x: 0, y: 0 };
  const cell = pieceCell(slot, piece);
  const stacked = SLOTS.flatMap((candidateSlot) =>
    pieces[candidateSlot]
      .filter((candidate) => {
        if (candidate.position === HOME) return false;
        const candidateCell = pieceCell(candidateSlot, candidate);
        return candidateCell.row === cell.row && candidateCell.col === cell.col;
      })
      .map((candidate) => `${candidateSlot}-${candidate.id}`),
  );
  const index = stacked.indexOf(`${slot}-${piece.id}`);
  if (stacked.length < 2 || index < 0) return { x: 0, y: 0 };
  const angle = (index / stacked.length) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.cos(angle) * 10, y: Math.sin(angle) * 10 };
}

/** Flat, classic Ludo pawn: no gradients, glow or decorative effects. */
function LudoPawn({ slot, active }: { slot: PlayerSlot; active: boolean }) {
  const tone = TONE[slot];
  return (
    <span
      aria-hidden
      className={cn(
        "relative block h-[clamp(1.65rem,6vw,2.25rem)] w-[clamp(1.35rem,5vw,1.85rem)]",
        active && "animate-hop",
      )}
    >
      <span
        className="absolute left-1/2 top-0 z-20 size-[43%] -translate-x-1/2 rounded-full border-2 border-white"
        style={{ backgroundColor: tone.solid }}
      />
      <span
        className="absolute bottom-[17%] left-1/2 z-10 h-[58%] w-[66%] -translate-x-1/2 rounded-t-full border-x-2 border-white"
        style={{ backgroundColor: tone.solid }}
      />
      <span
        className="absolute bottom-0 left-1/2 z-20 h-[25%] w-full -translate-x-1/2 rounded-full border-2 border-white"
        style={{ backgroundColor: tone.dark }}
      />
    </span>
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
  return (
    <div className="relative mx-auto w-full max-w-[37rem] overflow-hidden rounded-[1.6rem] border border-[#9b671f]/25 bg-[#f7ead3] p-1.5 shadow-[0_14px_30px_rgba(59,30,15,.18)] sm:p-2">
      <div
        dir="ltr"
        role="grid"
        aria-label="رقعة لودو كلاسيكية لشخصين"
        className="relative mx-auto aspect-square w-full select-none"
      >
        <img
          src="/assets/games/couple-ludo-board.webp"
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-contain"
        />

        <div className="absolute inset-[4.75%]">
          <div className="absolute inset-0 grid grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))]">
            {PLAYABLE_CELLS.map((cell) => (
              <span
                key={`${cell.row}-${cell.col}`}
                role="gridcell"
                className="border border-[#2d190d]/8"
                style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1 }}
              />
            ))}
          </div>

          {SAFE_TILES.map((trackPosition) => {
            const cell = LUDO_TRACK[trackPosition]!;
            return (
              <span
                key={`safe-${trackPosition}`}
                aria-hidden
                className="pointer-events-none absolute z-20 grid size-[4.8%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[#8b6427]/50 bg-[#fff8df]/95 text-[#8b6427]"
                style={{
                  left: `${((cell.col + 0.5) / 15) * 100}%`,
                  top: `${((cell.row + 0.5) / 15) * 100}%`,
                }}
              >
                <ShieldCheck className="size-[72%]" strokeWidth={2.4} />
              </span>
            );
          })}

          {SLOTS.flatMap((slot) =>
            QUICK_REWARD_STEPS.map((position) => {
              const cell = tileToCell(position, slot);
              return (
                <span
                  key={`reward-${slot}-${position}`}
                  className="pointer-events-none absolute z-10 grid size-[4.2%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/60 bg-[#f3c75d]/80 text-[#7c3150]"
                  style={{
                    left: `${((cell.col + 0.5) / 15) * 100}%`,
                    top: `${((cell.row + 0.5) / 15) * 100}%`,
                  }}
                >
                  <Heart className="size-[62%] fill-current" />
                </span>
              );
            }),
          )}

          {SLOTS.flatMap((slot) =>
            pieces[slot].map((piece) => {
              const cell = pieceCell(slot, piece);
              const offset = stackOffset(pieces, slot, piece);
              const pickable = slot === turn && selectable.includes(piece.id) && Boolean(onPick);
              const style = {
                left: `${((cell.col + 0.5) / 15) * 100}%`,
                top: `${((cell.row + 0.5) / 15) * 100}%`,
                "--pawn-x": `${offset.x}px`,
                "--pawn-y": `${offset.y}px`,
                transform: "translate(calc(-50% + var(--pawn-x)), calc(-62% + var(--pawn-y)))",
              } as CSSProperties;

              return (
                <button
                  key={`${slot}-${piece.id}`}
                  type="button"
                  disabled={!pickable}
                  onClick={pickable ? () => onPick?.(piece.id) : undefined}
                  aria-label={`${players[slot].name} — القطعة ${piece.id.toUpperCase()}`}
                  className={cn(
                    "absolute z-30 grid place-items-center transition-[left,top,transform] duration-150 ease-linear",
                    pickable
                      ? "z-40 cursor-pointer rounded-full outline-none ring-2 ring-[#f4c95d] ring-offset-1 focus-visible:ring-4"
                      : "pointer-events-none",
                  )}
                  style={style}
                >
                  <LudoPawn slot={slot} active={pickable} />
                </button>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
}
