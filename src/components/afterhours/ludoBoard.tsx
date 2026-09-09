import { Heart } from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
  BOARD_SIZE,
  HOME,
  LUDO_TRACK,
  tileToCell,
  type Piece,
  type PieceId,
} from "@/lib/game/board";
import type { Player, PlayerSlot } from "@/lib/game/types";

const SLOTS: PlayerSlot[] = ["player1", "player2"];

const TONE: Record<PlayerSlot, { solid: string; dark: string; glow: string }> = {
  player1: { solid: "#0863c8", dark: "#033c82", glow: "rgba(20,111,218,.48)" },
  player2: { solid: "#c10750", dark: "#76052e", glow: "rgba(193,7,80,.45)" },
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

const QUICK_REWARD_STEPS = [5, 12, 18, 25, 32, 39, 46, 53];

function playerProgress(pieces: Piece[]) {
  const total = pieces.reduce((sum, piece) => {
    if (piece.position === HOME) return sum;
    return sum + Math.min(BOARD_SIZE, piece.position);
  }, 0);
  return Math.round((total / (BOARD_SIZE * pieces.length)) * 100);
}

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
  return { x: Math.cos(angle) * 11, y: Math.sin(angle) * 11 };
}

function LudoPawn({ slot, active }: { slot: PlayerSlot; active: boolean }) {
  const tone = TONE[slot];
  return (
    <span
      aria-hidden
      className={cn(
        "relative block h-[clamp(2.2rem,9vw,3.15rem)] w-[clamp(1.65rem,7vw,2.35rem)]",
        active && "animate-hop",
      )}
      style={{ filter: `drop-shadow(0 5px 4px ${tone.glow})` }}
    >
      <span
        className="absolute left-1/2 top-0 z-20 size-[45%] -translate-x-1/2 rounded-full border border-white/75"
        style={{
          background: `radial-gradient(circle at 35% 28%, white 0 8%, ${tone.solid} 28%, ${tone.dark} 100%)`,
          boxShadow: `inset -3px -4px 5px ${tone.dark}, inset 2px 2px 3px rgba(255,255,255,.65)`,
        }}
      />
      <span
        className="absolute bottom-[16%] left-1/2 z-10 h-[55%] w-[68%] -translate-x-1/2 rounded-[55%_55%_28%_28%] border border-white/55"
        style={{
          background: `linear-gradient(100deg, ${tone.dark}, ${tone.solid} 42%, #ffffffaa 49%, ${tone.solid} 58%, ${tone.dark})`,
          clipPath: "polygon(31% 0,69% 0,90% 100%,10% 100%)",
        }}
      />
      <span
        className="absolute bottom-0 left-1/2 z-20 h-[26%] w-full -translate-x-1/2 rounded-[50%] border-2 border-white/70"
        style={{
          background: `linear-gradient(180deg, ${tone.solid}, ${tone.dark})`,
          boxShadow: `inset 0 3px 3px rgba(255,255,255,.45), 0 4px 5px rgba(38,20,27,.35)`,
        }}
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
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-[2rem] border border-[#9b671f]/30 bg-[#f7ead3] p-2 shadow-[0_20px_45px_rgba(59,30,15,.24)] sm:p-3">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <span className="truncate text-xs font-black text-[#0863c8]">{players.player1.name}</span>
          <span className="rounded-full border border-[#b98b3e]/35 bg-white/55 px-3 py-1 text-[10px] font-black text-[#57331f]">
            لودو لشخصين · 4 قطع
          </span>
          <span className="truncate text-xs font-black text-[#a80643]">{players.player2.name}</span>
        </div>

        <div
          dir="ltr"
          role="grid"
          aria-label="رقعة لودو كلاسيكية لشخصين"
          className="relative mx-auto aspect-square w-full max-w-[37rem] select-none"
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
                  className="border border-[#2d190d]/10"
                  style={{ gridRow: cell.row + 1, gridColumn: cell.col + 1 }}
                />
              ))}
            </div>

            {SLOTS.flatMap((slot) =>
              QUICK_REWARD_STEPS.map((position) => {
                const cell = tileToCell(position, slot);
                return (
                  <span
                    key={`reward-${slot}-${position}`}
                    className="pointer-events-none absolute z-10 grid size-[4.2%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/60 bg-[#f3c75d]/75 text-[#7c3150] shadow-sm"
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
                  transform: "translate(calc(-50% + var(--pawn-x)), calc(-58% + var(--pawn-y)))",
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
                        ? "z-40 cursor-pointer rounded-full outline-none ring-2 ring-[#f4c95d] ring-offset-2 focus-visible:ring-4"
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

        {selectable.length > 0 ? (
          <p className="mx-auto mt-1 w-fit animate-pulse rounded-full bg-[#5a1838] px-4 py-1.5 text-center text-[11px] font-black text-white shadow-lg">
            اضغط مباشرة على القطعة اللي عاوز تحركها
          </p>
        ) : null}

        <div className="mt-3 grid grid-cols-2 gap-2">
          {SLOTS.map((slot) => {
            const finished = pieces[slot].filter((piece) => piece.position >= BOARD_SIZE).length;
            const progress = playerProgress(pieces[slot]);
            return (
              <div
                key={slot}
                className={cn(
                  "rounded-2xl border bg-white/65 px-3 py-2 text-xs font-bold",
                  slot === "player1"
                    ? "border-[#0863c8]/25 text-[#0863c8]"
                    : "border-[#c10750]/25 text-[#a80643]",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate">{players[slot].name}</span>
                  <span>{finished}/4 وصلوا</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/8">
                  <div
                    className={cn("h-full rounded-full transition-[width] duration-500", slot === "player1" ? "bg-[#0863c8]" : "bg-[#c10750]")}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 rounded-2xl border border-[#f0c45a]/35 bg-[#fff8e9] px-3 py-2 text-center text-[11px] font-bold text-[#67364b]">
        <Heart className="size-4 fill-[#c10750] text-[#c10750]" />
        قلوب الطريق تفتح مكافآت رومانسية سريعة أثناء اللعب
      </div>
    </div>
  );
}
