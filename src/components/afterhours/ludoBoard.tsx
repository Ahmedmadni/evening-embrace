import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  DoorOpen,
  Gift,
  Heart,
  ShieldCheck,
} from "lucide-react";
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
  HOME,
  LUDO_TRACK,
  QUICK_REWARD_STEPS,
  SAFE_TILES,
  STORED_GIFT_STEPS,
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

const HOME_SPOTS: Record<
  PlayerSlot,
  Record<PieceId, { row: number; col: number }>
> = {
  player1: {
    a: { row: 10.525, col: 1.525 },
    b: { row: 10.525, col: 3.475 },
    c: { row: 12.475, col: 1.525 },
    d: { row: 12.475, col: 3.475 },
  },
  player2: {
    a: { row: 1.525, col: 10.525 },
    b: { row: 1.525, col: 12.475 },
    c: { row: 3.475, col: 10.525 },
    d: { row: 3.475, col: 12.475 },
  },
};

const HOME_LANES = [
  ...Array.from({ length: 5 }, (_, index) => ({
    row: 7,
    col: 13 - index,
    slot: "player2" as const,
  })),
  ...Array.from({ length: 5 }, (_, index) => ({
    row: 7,
    col: index + 1,
    slot: "player1" as const,
  })),
];

const BOARD_CELLS = Array.from({ length: 15 * 15 }, (_, index) => ({
  row: Math.floor(index / 15),
  col: index % 15,
}));

const TRACK_GUIDES = [
  { row: 6, col: 11, direction: "left" },
  { row: 3, col: 8, direction: "up" },
  { row: 4, col: 6, direction: "down" },
  { row: 6, col: 3, direction: "left" },
  { row: 8, col: 3, direction: "right" },
  { row: 11, col: 6, direction: "down" },
  { row: 10, col: 8, direction: "up" },
  { row: 8, col: 11, direction: "right" },
] as const;

const HOME_GATES = [
  { row: 7, col: 0, slot: "player1" as const, direction: "right" as const },
  { row: 7, col: 14, slot: "player2" as const, direction: "left" as const },
] as const;

function DirectionArrow({
  direction,
  className,
}: {
  direction: "up" | "down" | "left" | "right";
  className?: string;
}) {
  const Icon =
    direction === "up"
      ? ArrowUp
      : direction === "down"
        ? ArrowDown
        : direction === "left"
          ? ArrowLeft
          : ArrowRight;
  return <Icon className={className} strokeWidth={2.8} />;
}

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

function stackOffset(
  pieces: Record<PlayerSlot, Piece[]>,
  slot: PlayerSlot,
  piece: Piece,
) {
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
  const top = slot === "player1" ? 60 : 0;
  const left = slot === "player1" ? 0 : 60;
  const tone = TONE[slot];
  return (
    <div
      aria-hidden
      className="absolute rounded-[7%] border-[3px] border-[#6a4829] p-[7%]"
      style={{
        top: `${top}%`,
        left: `${left}%`,
        width: "40%",
        height: "40%",
        background: `linear-gradient(145deg, #f7dc91 0%, ${tone.solid} 8%, ${tone.solid} 72%, ${tone.dark} 100%)`,
        boxShadow:
          "0 3px 5px rgba(50,28,11,.32), inset 0 0 0 2px rgba(255,255,255,.25), inset 7px 8px 16px rgba(255,255,255,.13), inset -9px -10px 20px rgba(26,14,8,.28)",
      }}
    >
      <div
        className="relative size-full overflow-hidden rounded-[18%] border-[3px] border-[#8a6135]"
        style={{
          background:
            "radial-gradient(circle at 50% 58%, #fffdf7 0%, #fff7e7 58%, #dec08d 100%)",
          boxShadow:
            "inset 0 9px 14px rgba(75,43,15,.2), inset 0 -4px 7px rgba(255,255,255,.92), 0 2px 0 rgba(255,244,214,.72)",
        }}
      >
        <span className="absolute left-1/2 top-1/2 size-[24%] -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#d4b16f]/70" />
        <span className="absolute left-1/2 top-1/2 size-[13%] -translate-x-1/2 -translate-y-1/2 rotate-45 bg-[#d4b16f]/15" />
      </div>
    </div>
  );
}

function NeutralCorner({ top, left }: { top: number; left: number }) {
  return (
    <div
      aria-hidden
      className="absolute grid place-items-center border-2 border-[#6a4829] p-[8%]"
      style={{
        top: `${top}%`,
        left: `${left}%`,
        width: "40%",
        height: "40%",
        background:
          "radial-gradient(circle at 50% 42%, #fff8e9 0%, #ead6b4 68%, #d8bb8d 100%)",
        boxShadow:
          "inset 0 0 0 2px rgba(255,255,255,.45), inset 0 0 26px rgba(93,61,30,.14)",
      }}
    >
      <div
        className="relative size-full overflow-hidden rounded-[18%] border border-[#b28a50] bg-[#fff9eb]"
        style={{
          boxShadow: "inset 0 0 0 3px #eddbb8, 0 1px 0 rgba(255,255,255,.9)",
        }}
      >
        <span className="absolute left-1/2 top-1/2 size-[38%] -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[22%] border border-[#c9a768]/65" />
        <span className="absolute left-1/2 top-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rotate-45 border border-[#d5b97f]/55" />
        <span className="absolute left-1/2 top-1/2 size-[7%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#c49a57]/35" />
      </div>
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
    <div
      className="relative mx-auto w-full max-w-[43rem] rounded-[1.9rem] border border-[#704921] p-[clamp(.42rem,1.4vw,.75rem)]"
      style={{
        background:
          "linear-gradient(145deg, #f5d993 0%, #9a642d 10%, #e6bd67 18%, #6b3f20 28%, #bd8441 72%, #f0d28a 91%, #754722 100%)",
        boxShadow:
          "0 16px 34px rgba(48,29,14,.22), inset 0 1px 1px rgba(255,255,255,.8), inset 0 -2px 5px rgba(47,25,10,.42)",
      }}
    >
      <div className="rounded-[1.45rem] border border-[#3f2818] bg-[#f7e6c7] p-[clamp(.22rem,.8vw,.4rem)] shadow-[inset_0_0_0_2px_#e7c77f]">
        <div
          dir="ltr"
          role="grid"
          aria-label="رقعة لودو مسطحة لشخصين"
          className="relative mx-auto aspect-square w-full select-none overflow-hidden rounded-[1.12rem] bg-[#f7ead4]"
          style={{
            boxShadow:
              "inset 0 0 0 1px #51351f, inset 0 0 24px rgba(90,57,27,.12)",
          }}
        >
          <NeutralCorner top={0} left={0} />
          <NeutralCorner top={60} left={60} />
          <Yard slot="player1" />
          <Yard slot="player2" />

          {BOARD_CELLS.map((cell) => {
            const inCross =
              (cell.row >= 6 && cell.row <= 8) ||
              (cell.col >= 6 && cell.col <= 8);
            const inCenter =
              cell.row >= 6 && cell.row <= 8 && cell.col >= 6 && cell.col <= 8;
            if (!inCross || inCenter) return null;
            const unusedSeparator =
              cell.col === 7 &&
              ((cell.row >= 1 && cell.row <= 5) ||
                (cell.row >= 9 && cell.row <= 13));
            const lane = HOME_LANES.find(
              (candidate) =>
                candidate.row === cell.row && candidate.col === cell.col,
            );
            return (
              <span
                key={`cell-${cell.row}-${cell.col}`}
                role="gridcell"
                className="absolute border border-[#684726]"
                style={{
                  ...cellStyle(cell),
                  background: lane
                    ? TONE[lane.slot].solid
                    : unusedSeparator
                      ? "linear-gradient(145deg, #e2c99d 0%, #f0dfbf 50%, #d6b985 100%)"
                      : "#fffaf0",
                  boxShadow: lane
                    ? "inset 0 1px 0 rgba(255,255,255,.22), inset 0 -1px 0 rgba(40,20,8,.16)"
                    : unusedSeparator
                      ? "inset 2px 2px 4px rgba(91,58,28,.2), inset -1px -1px 2px rgba(255,255,255,.72)"
                      : "inset 0 1px 0 rgba(255,255,255,.9), inset 0 -1px 0 rgba(111,76,39,.12)",
                }}
              />
            );
          })}

          {TRACK_GUIDES.map((guide) => (
            <span
              key={`guide-${guide.row}-${guide.col}`}
              aria-hidden
              className="pointer-events-none absolute z-[15] grid place-items-center text-[#8a6843]/65"
              style={cellStyle(guide)}
            >
              <DirectionArrow
                direction={guide.direction}
                className="size-[48%]"
              />
            </span>
          ))}

          {HOME_GATES.map((gate) => (
            <span
              key={`gate-${gate.slot}`}
              aria-label={
                gate.slot === "player1"
                  ? "بوابة دخول البيت الأزرق"
                  : "بوابة دخول البيت النبيتي"
              }
              className="pointer-events-none absolute z-[22] grid place-items-center rounded-[18%] border-2 bg-[#fffaf0]/90"
              style={{
                ...cellStyle(gate),
                borderColor: TONE[gate.slot].solid,
                color: TONE[gate.slot].dark,
                boxShadow: `inset 0 0 0 2px ${TONE[gate.slot].solid}24`,
              }}
            >
              <DoorOpen
                className="absolute size-[52%] opacity-80"
                strokeWidth={2.4}
              />
              <DirectionArrow
                direction={gate.direction}
                className="absolute size-[34%] translate-y-[72%]"
              />
            </span>
          ))}

          <div
            aria-hidden
            className="absolute border border-[#684726] bg-[#fffaf0]"
            style={{ left: "40%", top: "40%", width: "20%", height: "20%" }}
          >
            <span className="absolute inset-0 bg-[#0863c8] [clip-path:polygon(100%_0,100%_100%,50%_50%)]" />
            <span className="absolute inset-0 bg-[#b30745] [clip-path:polygon(0_0,50%_50%,0_100%)]" />
            <span className="absolute inset-0 bg-[#d7ae47] [clip-path:polygon(0_0,100%_0,50%_50%)]" />
            <span className="absolute inset-0 bg-[#ead9ba] [clip-path:polygon(0_100%,50%_50%,100%_100%)]" />
            <span className="absolute left-1/2 top-1/2 size-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#684726] bg-[#f4cf67] shadow-[inset_0_0_0_2px_#ffe8a5]" />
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
                  className="block size-[76%] rounded-full border-[3px]"
                  style={{
                    borderColor: TONE[slot].dark,
                    background:
                      "radial-gradient(circle at 50% 68%, #fffdf8 0%, #f6e8cb 64%, #c79e62 100%)",
                    boxShadow:
                      "inset 0 5px 8px rgba(63,36,14,.35), inset 0 -3px 5px rgba(255,255,255,.95), 0 2px 2px rgba(55,31,12,.25)",
                  }}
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
                  <Heart
                    className="size-[45%] fill-current"
                    strokeWidth={1.8}
                  />
                </span>
              );
            }),
          )}

          {SLOTS.flatMap((slot) =>
            STORED_GIFT_STEPS.map((position) => {
              const cell = tileToCell(position, slot);
              return (
                <span
                  key={`stored-gift-${slot}-${position}`}
                  aria-hidden
                  className="pointer-events-none absolute z-20 grid place-items-center text-[#b27a12]"
                  style={cellStyle(cell)}
                >
                  <Gift
                    className="size-[48%] fill-[#f6d77a]/70"
                    strokeWidth={2.2}
                  />
                </span>
              );
            }),
          )}

          {SLOTS.flatMap((slot) =>
            pieces[slot].map((piece) => {
              const cell = pieceCell(slot, piece);
              const offset = stackOffset(pieces, slot, piece);
              const pickable =
                slot === turn &&
                selectable.includes(piece.id) &&
                Boolean(onPick);
              return (
                <button
                  key={`${slot}-${piece.id}`}
                  type="button"
                  disabled={!pickable}
                  onClick={pickable ? () => onPick?.(piece.id) : undefined}
                  aria-label={`${players[slot].name} — القطعة ${piece.id.toUpperCase()}`}
                  className={cn(
                    "absolute z-30 grid place-items-center transition-[left,top] duration-150 ease-linear",
                    pickable
                      ? "z-40 cursor-pointer outline-none"
                      : "pointer-events-none",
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
    </div>
  );
}
