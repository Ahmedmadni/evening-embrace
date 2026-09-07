import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { Panel } from "./base";
import { PlayerBadge } from "./game";
import { AppIcon } from "./appIcon";
import { LUCKY_OUTCOMES, wheelSectorAngles, type LuckyOutcome } from "@/lib/game/luckyWheel";
import type { Player, PlayerSlot } from "@/lib/game/types";

/* ------------------------------------------------------------- PlayerSelector */

export function LuckyPlayerSelector({
  players,
  selected,
  onSelect,
}: {
  players: Record<PlayerSlot, Player>;
  selected: PlayerSlot | null;
  onSelect: (slot: PlayerSlot) => void;
}) {
  const slots: PlayerSlot[] = ["player1", "player2"];
  return (
    <div className="grid grid-cols-2 gap-3">
      {slots.map((slot) => {
        const player = players[slot];
        return (
          <button
            key={slot}
            type="button"
            onClick={() => onSelect(slot)}
            aria-pressed={selected === slot}
            className={cn(
              "surface-card flex flex-col items-center gap-2 rounded-3xl p-4 press active:press-active",
              selected === slot ? "border-primary/60 shadow-gold ring-1 ring-primary/40" : "",
            )}
          >
            <PlayerBadge player={player} size="lg" />
            <p className="text-sm font-bold">{player.name}</p>
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------- Wheel */

const WHEEL_COLORS = ["var(--color-plum)", "var(--color-berry)"]; // brand alternation, theme-aware
const SIZE = 280;
const CENTER = SIZE / 2;
const RADIUS = SIZE / 2 - 6;

function polarToCartesian(angleDeg: number, radius: number) {
  // 0deg = top (12 o'clock), clockwise.
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CENTER + radius * Math.cos(rad), y: CENTER + radius * Math.sin(rad) };
}

function sectorPath(startDeg: number, endDeg: number) {
  const start = polarToCartesian(startDeg, RADIUS);
  const end = polarToCartesian(endDeg, RADIUS);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${start.x} ${start.y} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${end.x} ${end.y} Z`;
}

/**
 * Deterministic next rotation for a given (already-selected) outcome,
 * continuing forward from the wheel's current rotation so repeated spins
 * (e.g. the free "Spin Again" extra spin) keep turning rather than
 * snapping backward. The pointer is fixed at 0deg (top); rotating the
 * wheel clockwise by R moves the point that started at `landingAngle` to
 * (landingAngle + R) — solved here for the smallest positive R (mod 360)
 * plus full extra turns for visual effect.
 */
export function computeFinalRotation(
  outcomeId: string,
  fromRotation: number,
  extraTurns = 6,
): number {
  const idx = LUCKY_OUTCOMES.findIndex((o) => o.id === outcomeId);
  const angles = wheelSectorAngles(LUCKY_OUTCOMES.length);
  const sector = angles[idx < 0 ? 0 : idx]!;
  const landingAngle = sector.mid;
  const currentMod = ((fromRotation % 360) + 360) % 360;
  const delta = (((360 - landingAngle - currentMod) % 360) + 360) % 360;
  return fromRotation + delta + 360 * extraTurns;
}

export function LuckyWheel({
  rotation,
  spinning,
  reduceMotion,
  durationMs = 3200,
  onSpin,
  spinDisabled,
  spinLabel,
}: {
  rotation: number;
  spinning: boolean;
  reduceMotion: boolean;
  durationMs?: number;
  onSpin?: () => void;
  spinDisabled?: boolean;
  spinLabel: string;
}) {
  const { t } = useI18n();
  const angles = wheelSectorAngles(LUCKY_OUTCOMES.length);

  return (
    <div
      className="relative mx-auto flex flex-col items-center"
      style={{ width: SIZE, height: SIZE + 24 }}
    >
      {/* Fixed pointer/indicator */}
      <div
        aria-hidden
        className="absolute -top-1 left-1/2 z-10 -translate-x-1/2"
        style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.5))" }}
      >
        <svg width="28" height="24" viewBox="0 0 28 24">
          <polygon points="14,24 0,0 28,0" fill="var(--color-coral)" />
        </svg>
      </div>

      <div
        className="absolute inset-0 rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in oklab, var(--color-coral) 30%, transparent), transparent 70%)",
        }}
        aria-hidden
      />

      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={t("lucky_wheel_aria")}
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: reduceMotion
            ? spinning
              ? "transform 400ms ease-out"
              : "none"
            : spinning
              ? `transform ${durationMs}ms cubic-bezier(0.17, 0.85, 0.28, 1)`
              : "none",
        }}
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS + 4}
          fill="var(--color-plum-strong)"
          stroke="var(--color-coral)"
          strokeWidth={2}
        />
        {LUCKY_OUTCOMES.map((o, i) => {
          const { start, end, mid } = angles[i]!;
          const labelPos = polarToCartesian(mid, RADIUS * 0.68);
          return (
            <g key={o.id}>
              <path
                d={sectorPath(start, end)}
                fill={WHEEL_COLORS[i % 2]}
                stroke="var(--color-plum-strong)"
                strokeWidth={1}
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={20}
                transform={`rotate(${mid}, ${labelPos.x}, ${labelPos.y})`}
              >
                <AppIcon name={o.icon} className="size-5" />
              </text>
            </g>
          );
        })}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={SIZE * 0.14}
          fill="var(--color-plum)"
          stroke="var(--color-coral)"
          strokeWidth={2}
        />
      </svg>

      {onSpin ? (
        <button
          type="button"
          onClick={onSpin}
          disabled={spinDisabled}
          aria-label={spinLabel}
          className="press active:press-active absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full bg-gold text-primary-foreground shadow-gold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          style={{ width: SIZE * 0.24, height: SIZE * 0.24 }}
        >
          <span className="text-xs font-black uppercase tracking-widest">{spinLabel}</span>
        </button>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Result */

export function LuckyOutcomeLabel({ outcome }: { outcome: LuckyOutcome }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-2 text-lg font-bold">
      <AppIcon name={outcome.icon} className="size-5" />
      {t(outcome.labelKey)}
    </span>
  );
}

export function LuckyResultPanel({
  outcome,
  detail,
  children,
}: {
  outcome: LuckyOutcome;
  detail?: string | undefined;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
        {t("lucky_result_title")}
      </p>
      <div className="flex justify-center" aria-hidden>
        <AppIcon name={outcome.icon} className="size-10" />
      </div>
      <LuckyOutcomeLabel outcome={outcome} />
      {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
      {children}
    </Panel>
  );
}
