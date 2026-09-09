import type { ReactNode } from "react";
import { Square, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LuckyAction } from "@/lib/game/luckyWheel";
import { wheelSectorAngles } from "@/lib/game/luckyWheel";
import type { Player, PlayerSlot } from "@/lib/game/types";
import { AhButton, Panel } from "./base";
import { AppIcon } from "./appIcon";
import { PlayerBadge } from "./game";

export function LuckyPlayerSelector({ players, selected, onSelect }: {
  players: Record<PlayerSlot, Player>;
  selected: PlayerSlot | null;
  onSelect: (slot: PlayerSlot) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["player1", "player2"] as PlayerSlot[]).map((slot) => (
        <button
          key={slot}
          type="button"
          onClick={() => onSelect(slot)}
          aria-pressed={selected === slot}
          className={cn(
            "surface-card flex min-h-36 flex-col items-center justify-center gap-3 rounded-3xl p-4 press active:press-active",
            selected === slot && "border-accent/70 shadow-accent ring-2 ring-accent/30",
          )}
        >
          <PlayerBadge player={players[slot]} size="lg" />
          <span className="font-black">{players[slot].name}</span>
        </button>
      ))}
    </div>
  );
}

const SIZE = 400;
const CENTER = SIZE / 2;
const RADIUS = 184;
const COLORS = ["#101d45", "#8f2f70", "#14295b", "#ba496f", "#162e68", "#6f286d", "#0f224f", "#d16075"];

function polar(angle: number, radius: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(rad), y: CENTER + radius * Math.sin(rad) };
}

function sectorPath(startDeg: number, endDeg: number) {
  const start = polar(startDeg, RADIUS);
  const end = polar(endDeg, RADIUS);
  return `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${endDeg - startDeg > 180 ? 1 : 0} 1 ${end.x} ${end.y} Z`;
}

export function computeActionRotation(
  actionId: string,
  actions: LuckyAction[],
  fromRotation: number,
  extraTurns = 5,
): number {
  const index = Math.max(0, actions.findIndex((action) => action.id === actionId));
  const sector = wheelSectorAngles(actions.length)[index]!;
  const current = ((fromRotation % 360) + 360) % 360;
  const delta = ((360 - sector.mid - current) % 360 + 360) % 360;
  return fromRotation + delta + extraTurns * 360;
}

export function actionAtPointer(actions: LuckyAction[], rotation: number): LuckyAction | null {
  if (!actions.length) return null;
  const normalized = ((-rotation % 360) + 360) % 360;
  const angles = wheelSectorAngles(actions.length);
  const index = angles.findIndex(({ start, end }) => normalized >= start && normalized < end);
  return actions[index < 0 ? 0 : index] ?? null;
}

export function LuckyWheel({
  actions,
  rotation,
  phase,
  reduceMotion,
  onSpin,
  onStop,
}: {
  actions: LuckyAction[];
  rotation: number;
  phase: "ready" | "spinning" | "stopping" | "locked";
  reduceMotion: boolean;
  onSpin?: () => void;
  onStop?: () => void;
}) {
  const angles = wheelSectorAngles(actions.length);
  const canSpin = phase === "ready" && !!onSpin;
  const spinning = phase === "spinning";
  const stopping = phase === "stopping";

  return (
    <div className="relative mx-auto w-full max-w-[25rem] pb-5 pt-5">
      <style>{`@keyframes lucky-wheel-cruise{to{transform:rotate(360deg)}}`}</style>
      <div
        aria-hidden
        className="absolute inset-x-[10%] bottom-8 h-12 rounded-full bg-black/55 blur-xl"
      />
      <div className="relative aspect-square [perspective:900px]">
        <div className="absolute inset-[3%] translate-y-4 rounded-full bg-gradient-to-b from-[#b98133] via-[#4e2e1b] to-black shadow-2xl" />
        <div className="absolute inset-[1%] rounded-full bg-gradient-to-br from-[#ffe2a1] via-[#ad6e27] to-[#4b2818] p-[5px] shadow-[0_0_28px_rgba(225,102,132,.32)]">
          <div className="h-full rounded-full bg-[#090f25] p-2 shadow-[inset_0_0_24px_rgba(0,0,0,.9)]">
            <svg
              className="h-full w-full rounded-full"
              viewBox={`0 0 ${SIZE} ${SIZE}`}
              role="img"
              aria-label="عجلة الحظ الدوارة"
              style={{
                transform: `rotate(${rotation}deg)`,
                animation: spinning && !reduceMotion ? "lucky-wheel-cruise 700ms linear infinite" : undefined,
                transition: stopping ? `transform ${reduceMotion ? 500 : 2200}ms cubic-bezier(.12,.72,.12,1)` : undefined,
                filter: "drop-shadow(0 8px 8px rgba(0,0,0,.45))",
              }}
            >
              <defs>
                <radialGradient id="luckyShine" cx="35%" cy="24%" r="75%">
                  <stop offset="0" stopColor="#ffffff" stopOpacity=".25" />
                  <stop offset=".38" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset="1" stopColor="#000000" stopOpacity=".32" />
                </radialGradient>
              </defs>
              {actions.map((action, index) => {
                const angle = angles[index]!;
                const pos = polar(angle.mid, 128);
                const lines = action.label.split("\n");
                return (
                  <g key={action.id}>
                    <path d={sectorPath(angle.start, angle.end)} fill={COLORS[index % COLORS.length]} stroke="#d8a353" strokeWidth="1.6" />
                    <g transform={`rotate(${angle.mid}, ${pos.x}, ${pos.y})`}>
                      <text x={pos.x} y={pos.y - 5} textAnchor="middle" fill="#fff7ea" fontSize="13" fontWeight="900" fontFamily="inherit">
                        {lines.map((line, lineIndex) => (
                          <tspan key={line} x={pos.x} dy={lineIndex === 0 ? 0 : 16}>{line}</tspan>
                        ))}
                      </text>
                      <text x={pos.x} y={pos.y + 30} textAnchor="middle" fill="#ffd57e" fontSize="11" fontWeight="800">+{action.points}</text>
                    </g>
                  </g>
                );
              })}
              <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="url(#luckyShine)" pointerEvents="none" />
              <circle cx={CENTER} cy={CENTER} r="48" fill="#0a1128" stroke="#e4ae59" strokeWidth="6" />
              <circle cx={CENTER} cy={CENTER} r="36" fill="url(#luckyShine)" stroke="#fff0ba" strokeWidth="1" />
            </svg>
          </div>
        </div>

        <div className="pointer-events-none absolute -top-1 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_5px_4px_rgba(0,0,0,.65)]" aria-hidden>
          <div className="h-0 w-0 border-x-[18px] border-t-[38px] border-x-transparent border-t-[#ff6c8f]" />
        </div>

        <button
          type="button"
          onClick={canSpin ? onSpin : undefined}
          disabled={!canSpin}
          className="absolute left-1/2 top-1/2 z-10 flex size-[18%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#ffe5a8] bg-gradient-to-br from-[#f3c56f] to-[#9e5b24] text-[clamp(.65rem,3vw,.85rem)] font-black text-[#24130c] shadow-[0_5px_10px_rgba(0,0,0,.55)] transition active:scale-95 disabled:cursor-default"
        >
          {spinning || stopping ? "تلف…" : canSpin ? "اضغط للف" : "الحظ"}
        </button>
      </div>

      {spinning ? (
        <AhButton block size="lg" onClick={onStop} className="mt-5 animate-rise bg-[#e64f73] text-white shadow-[0_10px_26px_rgba(230,79,115,.35)]">
          <Square className="size-4 fill-current" /> إيقاف العجلة
        </AhButton>
      ) : null}
    </div>
  );
}

export function LuckyScoreboard({ players, scores, turn }: {
  players: Record<PlayerSlot, Player>;
  scores: Record<PlayerSlot, number>;
  turn: PlayerSlot | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["player1", "player2"] as PlayerSlot[]).map((slot) => (
        <Panel key={slot} className={cn("flex items-center gap-3 p-3", turn === slot && "border-accent/60 ring-1 ring-accent/30")}>
          <PlayerBadge player={players[slot]} size="sm" />
          <div className="min-w-0">
            <p className="truncate text-xs font-bold">{players[slot].name}</p>
            <p className="text-xl font-black tabular-nums text-accent">{scores[slot]}</p>
          </div>
        </Panel>
      ))}
    </div>
  );
}

export function LuckyActionPanel({ action, categoryLabel, playerName, children }: {
  action: LuckyAction;
  categoryLabel?: string | undefined;
  playerName: string;
  children?: ReactNode;
}) {
  return (
    <Panel className="animate-rise space-y-4 border-accent/40 bg-gradient-to-b from-primary/10 to-surface p-6 text-center shadow-accent">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
        <AppIcon name={action.icon} className="size-7" />
      </div>
      <div>
        <p className="text-xs font-bold text-muted-foreground">وقفت عند سهم الاختيار{categoryLabel ? `: ${categoryLabel}` : ""} · دور {playerName}</p>
        <h2 className="mt-2 text-2xl font-black">{action.label.replace("\n", " ")}</h2>
        <p className="mt-2 leading-7 text-muted-foreground">{action.detail}</p>
      </div>
      <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-4 py-2 text-sm font-black text-accent">
        <Trophy className="size-4" /> +{action.points} نقطة حظ
      </div>
      <p className="text-xs leading-5 text-muted-foreground">اقتراح فقط — أي منكما يقدر يوقف أو يعدّي من غير ضغط أو عقوبة.</p>
      {children}
    </Panel>
  );
}
