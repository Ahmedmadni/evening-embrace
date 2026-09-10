import { useEffect, useRef, useState, type CSSProperties } from "react";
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

/** Keeps the settled result dominant while still exposing the cube's top/right depth. */
const DICE_CAMERA_TRANSFORM = "rotateX(-13deg) rotateY(18deg)";

const DICE_PARTICLES = Array.from({ length: 28 }, (_, index) => {
  const angle = (index / 28) * Math.PI * 2 + (index % 3) * 0.12;
  const distance = 42 + (index % 5) * 9;
  return {
    "--dice-particle-x": `${Math.cos(angle) * distance}px`,
    "--dice-particle-y": `${Math.sin(angle) * distance - 12}px`,
    "--dice-particle-delay": `${(index % 7) * 18}ms`,
    "--dice-particle-color":
      index % 3 === 0 ? "#f4c95d" : index % 3 === 1 ? "#65b7ff" : "#b30745",
  } as CSSProperties;
});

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
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 overflow-hidden rounded-[18px] border-2 border-[#fffdf9] p-2.5 outline outline-1 outline-[#bdaaa1]/55 [backface-visibility:hidden]"
      style={{
        transform: FACE_TRANSFORM[value],
        backfaceVisibility: "hidden",
        WebkitBackfaceVisibility: "hidden",
        background:
          "radial-gradient(circle at 30% 20%, #ffffff 0%, #fffdf8 24%, #f4e9dc 70%, #d6c3b7 100%)",
        boxShadow:
          "inset 7px 7px 12px rgba(255,255,255,.98), inset -9px -9px 15px rgba(74,34,48,.22), inset 0 0 0 3px rgba(239,224,211,.75), 0 2px 4px rgba(44,17,29,.28)",
      }}
    >
      <span className="pointer-events-none absolute inset-[5px] rounded-[13px] border border-white/80 shadow-[inset_0_0_7px_rgba(121,82,91,.16)]" />
      <span className="pointer-events-none absolute -start-4 -top-6 h-14 w-20 rotate-[-28deg] rounded-full bg-white/75 blur-md" />
      <span className="pointer-events-none absolute -bottom-8 -end-6 size-16 rounded-full bg-[#8e5a70]/12 blur-lg" />
      {Array.from({ length: 9 }, (_, index) => {
        const on = pips.some(([row, col]) => row * 3 + col === index);
        return (
          <span key={index} className="relative z-10 grid place-items-center">
            {on ? (
              <span
                className="size-[14px] rounded-full bg-[radial-gradient(circle_at_38%_32%,#6d3349_0%,#32101f_48%,#12050b_100%)]"
                style={{
                  boxShadow:
                    "inset 2px 2px 4px rgba(0,0,0,.82), inset -1px -1px 2px rgba(255,255,255,.24), 0 1px 1px rgba(255,255,255,.85), 0 -1px 2px rgba(43,12,24,.38)",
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
  const turnsRef = useRef({ x: 0, y: 0, z: 0 });
  const wasRollingRef = useRef(false);
  const [transform, setTransform] = useState("rotateX(-20deg) rotateY(32deg)");
  const [burstKey, setBurstKey] = useState(0);

  useEffect(() => {
    if (value === null) return;
    const orientation = FACE_ORIENTATION[value] ?? FACE_ORIENTATION[1]!;

    if (rolling) {
      turnsRef.current = {
        x: turnsRef.current.x + randomTurns(4, 7),
        y: turnsRef.current.y + randomTurns(5, 8),
        z: turnsRef.current.z + (randomTurns(0, 1) === 0 ? -1 : 1),
      };
      setTransform(
        `rotateX(${turnsRef.current.x * 360 + orientation.x}deg) rotateY(${turnsRef.current.y * 360 + orientation.y}deg) rotateZ(${turnsRef.current.z * 360}deg)`,
      );
      return;
    }

    setTransform(
      `rotateX(${turnsRef.current.x * 360 + orientation.x}deg) rotateY(${turnsRef.current.y * 360 + orientation.y}deg) rotateZ(${turnsRef.current.z * 360}deg)`,
    );
  }, [rolling, value]);

  useEffect(() => {
    if (wasRollingRef.current && !rolling)
      setBurstKey((current) => current + 1);
    wasRollingRef.current = rolling;
  }, [rolling]);

  return (
    <button
      type="button"
      onClick={onRoll}
      disabled={disabled || rolling}
      aria-label={label}
      aria-busy={rolling}
      data-dice-result={value ?? undefined}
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
      style={{ perspective: "720px", perspectiveOrigin: "50% 42%" }}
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
          "pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(101,183,255,.2),rgba(244,201,93,.09)_46%,transparent_72%)] blur-md transition-opacity duration-500",
          rolling ? "scale-125 opacity-100" : "scale-100 opacity-60",
        )}
      />

      {burstKey > 0 ? (
        <span
          key={burstKey}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-30"
        >
          {DICE_PARTICLES.map((style, index) => (
            <span key={index} className="dice-particle" style={style} />
          ))}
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
          "relative block size-[82px] [transform-style:preserve-3d]",
          rolling ? "dice-roll-lift" : "dice-idle-float",
        )}
      >
        <span
          className="relative block size-[82px] [transform-style:preserve-3d]"
          style={{
            transform: DICE_CAMERA_TRANSFORM,
            transformStyle: "preserve-3d",
          }}
        >
          <span
            className="relative block size-[82px] [transform-style:preserve-3d] [will-change:transform]"
            style={{
              transform,
              transformStyle: "preserve-3d",
              transition: rolling
                ? "transform 1750ms cubic-bezier(.08,.78,.16,1)"
                : "transform 320ms cubic-bezier(.2,.8,.2,1)",
            }}
          >
            {[1, 2, 3, 4, 5, 6].map((face) => (
              <DiceFace key={face} value={face} />
            ))}
          </span>
        </span>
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
