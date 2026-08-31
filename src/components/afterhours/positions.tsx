import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { AhButton, Panel } from "./base";
import type { PositionCard } from "@/lib/game/positionDeck";

/* -------------------------------------------------------------- CardBack */

/** Same premium back for every face-down card — CSS/SVG only, no thumbnail. */
export function PositionCardBack({
  index,
  disabled,
  onSelect,
}: {
  index: number;
  disabled?: boolean;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-label={`${t("position_card_label")} ${index + 1}`}
      className={cn(
        "group relative aspect-[3/4] w-full overflow-hidden rounded-2xl border press active:press-active disabled:opacity-60",
        "border-[color:color-mix(in_oklab,var(--level-hot)_45%,transparent)]",
        "bg-[linear-gradient(155deg,#241016_0%,#160b10_55%,#2a1420_100%)]",
        "shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--champagne)_35%,transparent)]",
      )}
    >
      <span
        aria-hidden
        className="absolute inset-2 rounded-xl border border-[color:color-mix(in_oklab,var(--champagne)_55%,transparent)]"
      />
      <svg
        aria-hidden
        viewBox="0 0 64 64"
        className="absolute inset-0 m-auto size-9 opacity-70"
        style={{ color: "var(--champagne)" }}
      >
        <path
          d="M32 8c9 8 9 16 0 24-9 8-9 16 0 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M32 8c-9 8-9 16 0 24 9 8 9 16 0 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.6"
        />
        <circle cx="32" cy="32" r="3" fill="currentColor" />
      </svg>
      <span className="absolute inset-0 rounded-2xl opacity-0 transition-opacity group-enabled:group-hover:opacity-100 group-enabled:group-active:opacity-100 bg-primary/10" />
    </button>
  );
}

/* -------------------------------------------------------------- HandGrid */

export function PositionHandGrid({
  count,
  disabled,
  onSelect,
}: {
  count: number;
  disabled?: boolean;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3" role="group" aria-label="face-down-cards">
      {Array.from({ length: count }, (_, i) => (
        <PositionCardBack key={i} index={i} disabled={!!disabled} onSelect={() => onSelect(i)} />
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- Reveal */

export function PositionRevealCard({ card, onError }: { card: PositionCard; onError: () => void }) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 p-3 text-center">
      <div className="overflow-hidden rounded-2xl bg-black/30">
        <img
          src={card.imageUrl}
          alt={`${t("position_revealed_alt")} #${card.id}`}
          loading="eager"
          onError={onError}
          className="mx-auto max-h-[60vh] w-full object-contain"
        />
      </div>
      <p className="text-[11px] font-semibold tabular-nums text-muted-foreground">#{card.id}</p>
    </Panel>
  );
}

export function PositionImageError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 p-5 text-center">
      <div className="text-3xl">🖼️</div>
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
    <Panel className="animate-rise flex flex-col items-center gap-3 py-12 text-center">
      <div className="text-3xl">🃏</div>
      <p className="font-semibold text-foreground">{t("position_empty_title")}</p>
      <p className="text-sm text-muted-foreground">{t("position_empty_body")}</p>
    </Panel>
  );
}
