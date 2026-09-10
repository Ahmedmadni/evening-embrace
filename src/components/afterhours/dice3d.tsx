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
  1: "rotateY(0deg) translateZ(41px)",
  6: "rotateY(180deg) translateZ(41px)",
  2: "rotateX(90deg) translateZ(41px)",
  5: "rotateX(-90deg) translateZ(41px)",
  3: "rotateY(90deg) translateZ(41px)",
  4: "rotateY(-90deg) translateZ(41px)",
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
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 overflow-hidden rounded-[19px] border border-white/90 p-2.5 [backface-visibility:hidden]"
      style={{
        transform: FACE_TRANSFORM[value],
        background:
          "linear-gradient(145deg, #fffdf8 0%, #f6efe5 58%, #ddd1c3 100%)",
        boxShadow:
          "inset 5px 5px 10px rgba(255,255,255,.95), inset -7px -7px 13px rgba(74,34,48,.18), 0 0 1px rgba(44,17,29,.5)",
      }}
    >
      <span className="pointer-events-none absolute inset-[5px] rounded-[15px] border border-white/60" />
      <span className="pointer-events-none absolute -start-5 -top-7 h-16 w-20 rotate-[-28deg] rounded-full bg-white/55 blur-md" />
      {Array.from({ length: 9 }, (_, index) => {
        const on = pips.some(([row, col]) => row * 3 + col === index);
        return (
          <span key={index} className="relative z-10 grid place-items-center">
            {on ? (
              <span
                className="size-[13px] rounded-full bg-[#33111f]"
                style={{
                  boxShadow:
                    "inset 2px 2px 3px rgba(0,0,0,.72), inset -1px -1px 2px rgba(255,255,255,.2), 0 1px 1px rgba(255,255,255,.8)",
                }}
              />
            ) : null}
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
  minimal = false,
}: {
  value: number | null;
  rolling: boolean;
  disabled?: boolean;
  onRoll: () => void;
  label: string;
  /** Compact board mode: the die itself is the only visible control. */
  minimal?: boolean;
}) {
  const turnsRef = useRef({ x: 0, y: 0 });
  const [transform, setTransform] = useState("rotateX(-20deg) rotateY(32deg)");

  useEffect(() => {
    if (value === null) return;
    const orientation = FACE_ORIENTATION[value] ?? FACE_ORIENTATION[1]!;

    if (rolling) {
      turnsRef.current = {
        x: turnsRef.current.x + randomTurns(4, 7),
        y: turnsRef.current.y + randomTurns(5, 8),
      };
      setTransform(
        `rotateX(${turnsRef.current.x * 360 + orientation.x}deg) rotateY(${turnsRef.current.y * 360 + orientation.y}deg) rotateZ(${randomTurns(-1, 1) * 360}deg)`,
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
        "group relative grid shrink-0 place-items-center press disabled:opacity-50",
        minimal
          ? "size-28 overflow-visible border-0 bg-transparent shadow-none"
          : "size-36 overflow-hidden rounded-[2.25rem] border border-white/60 bg-[radial-gradient(circle_at_50%_22%,rgba(255,255,255,.96),rgba(244,233,224,.88)_48%,rgba(190,166,176,.38))] shadow-[inset_0_1px_0_rgba(255,255,255,.9),0_12px_0_rgba(68,22,43,.12),0_20px_34px_rgba(38,12,27,.24)]",
        !minimal &&
          !disabled &&
          !rolling &&
          "ring-2 ring-coral/45 ring-offset-2 ring-offset-background",
        !minimal &&
          rolling &&
          "shadow-[inset_0_1px_0_rgba(255,255,255,.9),0_7px_0_rgba(68,22,43,.12),0_13px_24px_rgba(38,12,27,.2)]",
      )}
      style={{ perspective: "900px" }}
    >
      {!minimal ? (
        <span className="absolute inset-x-5 top-2 h-10 rounded-full bg-white/50 blur-xl" />
      ) : null}
      {!minimal ? (
        <span className="absolute -top-2 z-20 rounded-full border border-white/70 bg-[#6f173d] px-3 py-1 text-[10px] font-black text-white shadow-[0_4px_10px_rgba(75,18,46,.28)]">
          {rolling ? "بيتدحرج…" : "ارمي النرد"}
        </span>
      ) : null}

      <span
        aria-hidden
        className={cn(
          "absolute bottom-[18px] h-5 w-[86px] rounded-full bg-[#32101f]/25 blur-[7px] transition-all duration-500",
          rolling ? "scale-75 opacity-40" : "scale-100 opacity-80",
        )}
      />

      <span
        className={cn(
          "relative block size-[82px] [transform-style:preserve-3d] [will-change:transform] drop-shadow-[0_12px_12px_rgba(49,16,31,.22)]",
          rolling && "-translate-y-4 scale-[1.04]",
        )}
        style={{
          transform,
          transition: rolling
            ? "transform 1050ms cubic-bezier(.12,.72,.18,1), translate 240ms cubic-bezier(.2,.8,.2,1), scale 240ms ease"
            : "transform 260ms cubic-bezier(.2,.8,.2,1), translate 260ms ease, scale 260ms ease",
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <DiceFace key={face} value={face} />
        ))}
      </span>

      {!minimal ? (
        <span className="absolute bottom-2 text-[9px] font-bold text-plum/55">
          {value === null ? "جاهز للرمي" : `النتيجة: ${value}`}
        </span>
      ) : null}
      <span className="sr-only">
        {rolling
          ? "جاري رمي النرد"
          : value === null
            ? "النرد جاهز للرمي"
            : `نتيجة النرد ${value}`}
      </span>
    </button>
  );
}
