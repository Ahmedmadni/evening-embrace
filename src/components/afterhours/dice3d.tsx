import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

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

const FACE_ORIENTATION: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: -90, y: 0 },
  3: { x: 0, y: -90 },
  4: { x: 0, y: 90 },
  5: { x: 90, y: 0 },
  6: { x: 0, y: 180 },
};

const FACE_TRANSFORM: Record<number, string> = {
  1: "rotateY(0deg) translateZ(36px)",
  6: "rotateY(180deg) translateZ(36px)",
  2: "rotateX(90deg) translateZ(36px)",
  5: "rotateX(-90deg) translateZ(36px)",
  3: "rotateY(90deg) translateZ(36px)",
  4: "rotateY(-90deg) translateZ(36px)",
};

function randomTurns(min: number, max: number) {
  const span = max - min + 1;
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return min + ((buffer[0] ?? 0) % span);
  }
  return min + Math.floor(Math.random() * span);
}

function DiceFace({ value }: { value: number }) {
  const pips = PIPS[value] ?? [];
  return (
    <span
      aria-hidden
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-2xl border-2 border-plum/20 bg-ivory p-2 shadow-[inset_0_0_14px_rgba(57,15,39,0.10)] [backface-visibility:hidden]"
      style={{ transform: FACE_TRANSFORM[value] }}
    >
      {Array.from({ length: 9 }, (_, index) => {
        const on = pips.some(([row, col]) => row * 3 + col === index);
        return (
          <span key={index} className="grid place-items-center">
            {on ? <span className="size-3 rounded-full bg-plum shadow-sm" /> : null}
          </span>
        );
      })}
    </span>
  );
}

export function Dice3D({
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
  const turnsRef = useRef({ x: 0, y: 0 });
  const [transform, setTransform] = useState("rotateX(-18deg) rotateY(24deg)");

  useEffect(() => {
    if (value === null) return;
    const orientation = FACE_ORIENTATION[value] ?? FACE_ORIENTATION[1]!;

    if (rolling) {
      turnsRef.current = {
        x: turnsRef.current.x + randomTurns(3, 5),
        y: turnsRef.current.y + randomTurns(4, 6),
      };
      setTransform(
        `rotateX(${turnsRef.current.x * 360 + orientation.x}deg) rotateY(${turnsRef.current.y * 360 + orientation.y}deg)`,
      );
      return;
    }

    if (turnsRef.current.x === 0 && turnsRef.current.y === 0) {
      setTransform(`rotateX(${orientation.x}deg) rotateY(${orientation.y}deg)`);
    }
  }, [rolling, value]);

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={disabled || rolling}
      aria-label={label}
      aria-busy={rolling}
      className={cn(
        "group relative grid size-32 shrink-0 place-items-center rounded-[2rem] border-2 border-plum/15 bg-surface shadow-[0_10px_0_rgba(72,20,51,0.10),0_16px_28px_rgba(72,20,51,0.14)] press disabled:opacity-50",
        !disabled && !rolling && "border-coral/80",
      )}
      style={{ perspective: "720px" }}
    >
      <span className="absolute -top-2 z-20 rounded-full border border-coral/30 bg-cream px-2.5 py-1 text-[9px] font-black text-coral-strong shadow-sm">
        {rolling ? "بيتقلب…" : "ارمي"}
      </span>

      <span
        aria-hidden
        className={cn(
          "absolute bottom-3 h-4 w-20 rounded-full bg-plum/15 blur-md transition-all duration-500",
          rolling && "scale-75 opacity-50",
        )}
      />

      <span
        className={cn(
          "relative block size-[72px] [transform-style:preserve-3d]",
          rolling && "-translate-y-2",
        )}
        style={{
          transform,
          transition: rolling
            ? "transform 1050ms cubic-bezier(0.16, 0.82, 0.28, 1), translate 280ms ease"
            : "transform 220ms ease-out, translate 220ms ease-out",
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <DiceFace key={face} value={face} />
        ))}
      </span>

      <span className="sr-only">
        {rolling ? "جاري رمي النرد" : value === null ? "النرد جاهز للرمي" : `نتيجة النرد ${value}`}
      </span>
    </button>
  );
}
