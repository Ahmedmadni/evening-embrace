import { useState } from "react";
import { ImageOff, Layers, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { AhButton, Panel } from "./base";
import type { PositionCard } from "@/lib/game/positionDeck";
import type { PositionHandLayout } from "@/lib/game/positionNight";

/* -------------------------------------------------------------- CardBack */

/** Same premium back for every face-down card — CSS/SVG only, no thumbnail. */
export function PositionCardBack({
  index,
  disabled,
  onSelect,
  className,
  style,
}: {
  index: number;
  disabled?: boolean;
  onSelect: () => void;
  className?: string;
  style?: React.CSSProperties;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-label={`${t("position_card_label")} ${index + 1}`}
      style={style}
      className={cn(
        "group relative aspect-[3/4] overflow-hidden rounded-2xl border-[3px] border-plum bg-plum press active:press-active disabled:opacity-60",
        "shadow-elegant transition-transform duration-300 enabled:hover:-translate-y-2 enabled:hover:scale-[1.03]",
        className,
      )}
    >
      <span aria-hidden className="absolute inset-2 rounded-xl border border-coral/45" />
      <span aria-hidden className="absolute inset-0 grid place-items-center text-coral">
        <svg viewBox="0 0 64 64" className="size-10 opacity-90">
          <path
            d="M32 8c9 8 9 16 0 24-9 8-9 16 0 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M32 8c-9 8-9 16 0 24 9 8 9 16 0 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.55"
          />
          <circle cx="32" cy="32" r="3.5" fill="currentColor" />
        </svg>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------ Card hand */

export const POSITION_HAND_LAYOUTS: { value: PositionHandLayout; label: string }[] = [
  { value: "fan", label: "مروحة" },
  { value: "grid", label: "شبكة" },
  { value: "row", label: "صف" },
  { value: "stack", label: "رصة" },
];

export function PositionHandGrid({
  count,
  disabled,
  onSelect,
  layout = "fan",
}: {
  count: number;
  disabled?: boolean;
  onSelect: (index: number) => void;
  layout?: PositionHandLayout;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const mid = (count - 1) / 2;

  const select = (index: number) => {
    setPicked(index);
    window.setTimeout(() => onSelect(index), 240);
  };

  if (layout === "grid") {
    return (
      <div
        className="mx-auto grid w-full max-w-md grid-cols-3 gap-3"
        role="group"
        aria-label="face-down-cards"
      >
        {Array.from({ length: count }, (_, i) => (
          <PositionCardBack
            key={i}
            index={i}
            disabled={!!disabled || picked !== null}
            onSelect={() => select(i)}
            className={cn("w-full", picked === i && "-translate-y-2 scale-105")}
          />
        ))}
      </div>
    );
  }

  if (layout === "row") {
    return (
      <div
        className="flex w-full snap-x gap-3 overflow-x-auto px-1 pb-4 pt-2"
        role="group"
        aria-label="face-down-cards"
      >
        {Array.from({ length: count }, (_, i) => (
          <PositionCardBack
            key={i}
            index={i}
            disabled={!!disabled || picked !== null}
            onSelect={() => select(i)}
            className={cn("w-36 shrink-0 snap-center", picked === i && "-translate-y-2 scale-105")}
          />
        ))}
      </div>
    );
  }

  if (layout === "stack") {
    return (
      <div
        className="relative mx-auto h-[310px] w-full max-w-sm"
        role="group"
        aria-label="face-down-cards"
      >
        {Array.from({ length: count }, (_, i) => {
          const offset = i - mid;
          const isPicked = picked === i;
          return (
            <PositionCardBack
              key={i}
              index={i}
              disabled={!!disabled || picked !== null}
              onSelect={() => select(i)}
              className="absolute left-1/2 top-3 w-[44%]"
              style={{
                transform: isPicked
                  ? "translateX(-50%) translateY(-18px) scale(1.1) rotate(0deg)"
                  : `translateX(calc(-50% + ${offset * 30}px)) translateY(${Math.abs(offset) * 7}px) rotate(${offset * 3}deg)`,
                zIndex: isPicked ? 30 : i + 1,
              }}
            />
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="relative mx-auto flex h-[300px] w-full max-w-md items-end justify-center"
      role="group"
      aria-label="face-down-cards"
    >
      {Array.from({ length: count }, (_, i) => {
        const offset = i - mid;
        const isPicked = picked === i;
        return (
          <PositionCardBack
            key={i}
            index={i}
            disabled={!!disabled || picked !== null}
            onSelect={() => select(i)}
            className={cn("absolute w-[42%]", isPicked && "z-20")}
            style={{
              transform: isPicked
                ? "translateY(-28px) scale(1.12) rotate(0deg)"
                : `translateX(${offset * 46}px) translateY(${Math.abs(offset) * 10}px) rotate(${offset * 7}deg)`,
              zIndex: isPicked ? 30 : 10 - Math.abs(offset),
            }}
          />
        );
      })}
    </div>
  );
}

/* --------------------------------------------------------------- Reveal */

export function PositionRevealCard({ card, onError }: { card: PositionCard; onError?: () => void }) {
  const { t } = useI18n();
  return (
    <Panel className="animate-flip-in space-y-3 rounded-3xl border-2 p-3 text-center">
      <div className="overflow-hidden rounded-2xl border-2 border-plum/15 bg-cream">
        <img
          src={card.imageUrl}
          alt={`${t("position_revealed_alt")} #${card.id}`}
          loading="eager"
          onError={onError}
          className="mx-auto max-h-[58vh] w-full object-contain"
        />
      </div>
      <p className="flex items-center justify-center gap-1.5 text-caption tabular-nums">
        <Sparkles className="size-3.5 text-coral" /> #{card.id}
      </p>
    </Panel>
  );
}

export function PositionImageError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 rounded-3xl border-2 p-5 text-center">
      <ImageOff className="mx-auto size-8 text-muted-foreground" />
      <p className="text-sm font-semibold text-destructive">{t("position_load_error")}</p>
      <AhButton size="md" onClick={onRetry}>
        {t("position_pick_another")}
      </AhButton>
    </Panel>
  );
}

/* ---------------------------------------------------------------- Empty */

export function PositionEmptyState() {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise flex flex-col items-center gap-3 rounded-3xl py-12 text-center">
      <Layers className="size-8 text-muted-foreground" />
      <p className="font-semibold text-foreground">{t("position_empty_title")}</p>
      <p className="text-sm text-muted-foreground">{t("position_empty_body")}</p>
    </Panel>
  );
}
