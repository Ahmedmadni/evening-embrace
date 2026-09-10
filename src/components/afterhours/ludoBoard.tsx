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
const CELL_PERCENT = 100 / 15;

const TONE: Record<PlayerSlot, { solid: string; dark: string }> = {
  player1: { solid: "#0863c8", dark: "#033c82" },
  player2: { solid: "#b30745", dark: "#700329" },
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
  ...Array.from({ length: 5 }, (_, index) => ({ row: 7, col: 13 - index, slot: "player1" as const })),
  ...Array.from({ length: 5 }, (_, index) => ({ row: 7, col: index + 1, slot: "player2" as const })),
];

const BOARD_CELLS = Array.from({ length: 15 * 15 }, (_, index) => ({
  row: Math.floor(index / 15),
  col: index % 15,
}));

function pieceCell(slot: PlayerSlot, piece: Piece) {
  if (piece.position === HOME) return HOME_SPOTS[slot][piece.id];
  return tileToCell(piece.position, slot);
}

function cellStyle(cell: { row: number; col: number }): CSSProperties {
  return {
    left: `${cell.col * CELL_PERCENT}%`,
    top: `${cell.row * CELL_PERCENT}%`,
    width: `${CELL_PERCENT}%`,
    height: `${CELL_PERCENT}%`,
  };
}

function stackOffset(pieces: Record<PlayerSlot, Piece[]>, slot: PlayerSlot, piece: Piece) {
  if (piece.position === HOME) return { x: 0, y: 0, scale: 1 };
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
  if (stacked.length < 2 || index < 0) return { x: 0, y: 0, scale: 1 };
  const offsets = [
    { x: -18, y: -18 },
    { x: 18, y: -18 },
    { x: -18, y: 18 },
    { x: 18, y: 18 },
  ];
  return { ...(offsets[index % offsets.length] ?? offsets[0]!), scale: 0.68 };
}

/** A simple flat circular counter, sized from its exact 15x15 board cell. */
function LudoCounter({
  slot,
  active,
  offset,
}: {
  slot: PlayerSlot;
  active: boolean;
  offset: { x: number; y: number; scale: number };
}) {
  const tone = TONE[slot];
  return (
    <span
      aria-hidden
      className={cn(
        "block size-[68%] rounded-full border-2 outline outline-1 transition-transform",
        active && "ring-2 ring-[#f0bd3f] ring-offset-1",
      )}
      style={{
        backgroundColor: tone.solid,
        borderColor: "#fffdf7",
        outlineColor: tone.dark,
        transform: `translate(${offset.x}%, ${offset.y}%) scale(${offset.scale})`,
      }}
    />
  );
}

function Yard({ slot }: { slot: PlayerSlot }) {
  const top = slot === "player1" ? 0 : 60;
  const left = slot === "player1" ? 60 : 0;
  const tone = TONE[slot];
  return (
    <div
      aria-hidden
      className="absolute border-2 border-[#765531] p-[7%]"
      style={{ top: `${top}%`, left: `${left}%`, width: "40%", height: "40%", backgroundColor: tone.solid }}
    >
      <div className="size-full rounded-[18%] border-2 border-[#765531] bg-[#fffaf0]" />
    </div>
  );
}

function NeutralCorner({ top, left }: { top: number; left: number }) {
  return (
    <div
      aria-hidden
      className="absolute grid place-items-center border-2 border-[#765531] bg-[#efe0c5] p-[8%]"
      style={{ top: `${top}%`, left: `${left}%`, width: "40%", height: "40%" }}
    >
      <div className="size-full rounded-[18%] border border-[#b99a6c] bg-[#fff8e8]" />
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
  return (
    <div className="relative mx-auto w-full max-w-[42rem] rounded-[1.35rem] border-[3px] border-[#765531] bg-[#fffaf0] p-1 sm:p-1.5">
      <div
        dir="ltr"
        role="grid"
        aria-label="رقعة لودو مسطحة لشخصين"
        className="relative mx-auto aspect-square w-full select-none overflow-hidden rounded-[1rem] bg-[#f7ead4]"
      >
        <NeutralCorner top={0} left={0} />
        <NeutralCorner top={60} left={60} />
        <Yard slot="player1" />
        <Yard slot="player2" />

        {BOARD_CELLS.map((cell) => {
          const inCross = (cell.row >= 6 && cell.row <= 8) || (cell.col >= 6 && cell.col <= 8);
          const inCenter = cell.row >= 6 && cell.row <= 8 && cell.col >= 6 && cell.col <= 8;
          if (!inCross || inCenter) return null;
          const lane = HOME_LANES.find((candidate) => candidate.row === cell.row && candidate.col === cell.col);
          return (
            <span
              key={`cell-${cell.row}-${cell.col}`}
              role="gridcell"
              className="absolute border border-[#765531]"
              style={{
                ...cellStyle(cell),
                backgroundColor: lane ? TONE[lane.slot].solid : "#fffaf0",
              }}
            />
          );
        })}

        <div
          aria-hidden
          className="absolute border border-[#765531] bg-[#fffaf0]"
          style={{ left: "40%", top: "40%", width: "20%", height: "20%" }}
        >
          <span className="absolute inset-0 bg-[#0863c8] [clip-path:polygon(100%_0,100%_100%,50%_50%)]" />
          <span className="absolute inset-0 bg-[#b30745] [clip-path:polygon(0_0,50%_50%,0_100%)]" />
          <span className="absolute inset-0 bg-[#d7ae47] [clip-path:polygon(0_0,100%_0,50%_50%)]" />
          <span className="absolute inset-0 bg-[#ead9ba] [clip-path:polygon(0_100%,50%_50%,100%_100%)]" />
          <span className="absolute left-1/2 top-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#765531] bg-[#f4cf67]" />
        </div>

        {SLOTS.flatMap((slot) =>
          Object.values(HOME_SPOTS[slot]).map((cell, index) => (
            <span
              key={`home-${slot}-${index}`}
              aria-hidden
              className="absolute z-10 grid place-items-center"
              style={cellStyle(cell)}
            >
              <span
                className="block size-[76%] rounded-full border-2 bg-[#fffaf0]"
                style={{ borderColor: TONE[slot].dark }}
              />
            </span>
          )),
        )}

        {SAFE_TILES.map((trackPosition) => {
          const cell = LUDO_TRACK[trackPosition]!;
          return (
            <span
              key={`safe-${trackPosition}`}
              aria-hidden
              className="pointer-events-none absolute z-20 grid place-items-center text-[#765531]"
              style={cellStyle(cell)}
            >
              <ShieldCheck className="size-[52%]" strokeWidth={2.5} />
            </span>
          );
        })}

        {SLOTS.flatMap((slot) =>
          QUICK_REWARD_STEPS.map((position) => {
            const cell = tileToCell(position, slot);
            return (
              <span
                key={`reward-${slot}-${position}`}
                aria-hidden
                className="pointer-events-none absolute z-20 grid place-items-center text-[#a10843]"
                style={cellStyle(cell)}
              >
                <Heart className="size-[45%] fill-current" strokeWidth={1.8} />
              </span>
            );
          }),
        )}

        {SLOTS.flatMap((slot) =>
          pieces[slot].map((piece) => {
            const cell = pieceCell(slot, piece);
            const offset = stackOffset(pieces, slot, piece);
            const pickable = slot === turn && selectable.includes(piece.id) && Boolean(onPick);
            return (
              <button
                key={`${slot}-${piece.id}`}
                type="button"
                disabled={!pickable}
                onClick={pickable ? () => onPick?.(piece.id) : undefined}
                aria-label={`${players[slot].name} — القطعة ${piece.id.toUpperCase()}`}
                className={cn(
                  "absolute z-30 grid place-items-center transition-[left,top] duration-150 ease-linear",
                  pickable ? "z-40 cursor-pointer outline-none" : "pointer-events-none",
                )}
                style={cellStyle(cell)}
              >
                <LudoCounter slot={slot} active={pickable} offset={offset} />
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
