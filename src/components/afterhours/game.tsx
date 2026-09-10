import { Heart, HelpCircle, X, type LucideIcon } from "lucide-react";
import * as Icons from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { Panel, Pill, SelectableCard, AhButton } from "./base";
import { AppIcon } from "./appIcon";
import {
  CATEGORY_EMOJI,
  CURRENCIES,
  DURATIONS,
  LEVELS,
  PLAYER_COLOR_CLASS,
} from "@/lib/game/constants";

function iconFor(name: string): LucideIcon {
  return (Icons as unknown as Record<string, LucideIcon>)[name] ?? Icons.Sparkles;
}
import type {
  DurationMode,
  GameLevel,
  Player,
  PreferenceChoice,
  PreferenceCategory,
  Wallet,
} from "@/lib/game/types";
import type { ReactNode } from "react";

/* ------------------------------------------------------------ PlayerBadge */

export function PlayerBadge({
  player,
  size = "md",
  className,
}: {
  player: Player;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const illustrated = player.emoji.startsWith("/assets/avatars/");
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full ring-1 ring-border",
        PLAYER_COLOR_CLASS[player.color],
        size === "sm" && "size-8 text-base",
        size === "md" && "size-11 text-xl",
        size === "lg" && "size-16 text-3xl",
        className,
      )}
      aria-hidden
    >
      {illustrated ? (
        <img
          src={player.emoji}
          alt=""
          className="size-full rounded-full object-cover"
          draggable={false}
        />
      ) : (
        <AppIcon name={player.emoji} className={size === "sm" ? "size-4" : size === "md" ? "size-5" : "size-7"} />
      )}
    </span>
  );
}

/* ----------------------------------------------------------- CoupleHeader */

export function CoupleHeader({
  player1,
  player2,
  caption,
}: {
  player1: Player;
  player2: Player;
  caption?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-center gap-4">
      <div className="flex flex-col items-center gap-2">
        <PlayerBadge player={player1} size="lg" />
        <span className="text-sm font-semibold">{player1.name}</span>
      </div>
      <div className="flex flex-col items-center gap-1 pb-6">
        <Heart className="size-5 animate-pulse-soft text-accent" fill="currentColor" aria-hidden />
        {caption}
      </div>
      <div className="flex flex-col items-center gap-2">
        <PlayerBadge player={player2} size="lg" />
        <span className="text-sm font-semibold">{player2.name}</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- ScoreDisplay */

export function ScoreDisplay({
  player,
  score,
  align = "start",
}: {
  player: Player;
  score: number;
  align?: "start" | "end";
}) {
  const { t } = useI18n();
  return (
    <div
      className={cn("flex flex-1 flex-col gap-1", align === "end" ? "items-end" : "items-start")}
    >
      <div className="flex items-center gap-2">
        <PlayerBadge player={player} size="sm" />
        <span className="truncate text-sm font-semibold">{player.name}</span>
      </div>
      <span className="text-2xl font-bold text-gold tabular-nums">
        {score} <span className="text-xs font-semibold text-muted-foreground">{t("points")}</span>
      </span>
    </div>
  );
}

/* ------------------------------------------------------------- WalletBar */

export function WalletBar({ wallet, compact }: { wallet: Wallet; compact?: boolean }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 overflow-x-auto">
      {CURRENCIES.map((c) => {
        const CIcon = iconFor(c.icon);
        return (
          <div
            key={c.key}
            className="surface-card flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5"
            title={t(c.key)}
          >
            <CIcon className="size-3.5 text-accent" aria-hidden strokeWidth={2.25} />
            <span className="text-sm font-bold tabular-nums">{wallet[c.key]}</span>
            {!compact ? (
              <span className="text-[11px] text-muted-foreground">{t(c.key)}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/* ----------------------------------------------------- DurationSelector */

export function DurationSelector({
  value,
  onChange,
}: {
  value: DurationMode | null;
  onChange: (v: DurationMode) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3">
      {DURATIONS.map((d) => (
        <SelectableCard key={d.key} selected={value === d.key} onClick={() => onChange(d.key)}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-base font-bold">{t(`duration_${d.key}`)}</p>
              <p className="text-xs text-muted-foreground">
                {d.rounds} {t("rounds")}
              </p>
            </div>
            <Pill tone={value === d.key ? "gold" : "muted"}>
              {d.minutes ? `${d.minutes} ${t("minutes")}` : t("open_ended")}
            </Pill>
          </div>
        </SelectableCard>
      ))}
    </div>
  );
}

/* -------------------------------------------------------- LevelSelector */

export function LevelSelector({
  value,
  onChange,
}: {
  value: GameLevel | null;
  onChange: (v: GameLevel) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-3">
      {LEVELS.map((l) => {
        const LevelIcon = iconFor(l.icon);
        return (
          <SelectableCard key={l.key} selected={value === l.key} onClick={() => onChange(l.key)}>
            <div className="flex items-start gap-3">
              <span
                className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `color-mix(in oklab, ${l.colorVar} 20%, transparent)` }}
              >
                <LevelIcon
                  className="size-5"
                  style={{ color: l.colorVar }}
                  strokeWidth={2}
                  aria-hidden
                />
              </span>
              <div className="min-w-0">
                <p className="text-base font-bold" style={{ color: l.colorVar }}>
                  {t(`level_${l.key}`)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t(`level_${l.key}_desc`)}
                </p>
              </div>
            </div>
          </SelectableCard>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------- PreferenceCard */

const CHOICES: { key: PreferenceChoice; icon: LucideIcon; labelKey: string }[] = [
  { key: "want", icon: Heart, labelKey: "pref_want" },
  { key: "maybe", icon: HelpCircle, labelKey: "pref_maybe" },
  { key: "not_tonight", icon: X, labelKey: "pref_no" },
];

export function PreferenceCard({
  id,
  category,
  value,
  onChange,
}: {
  id: string;
  category: PreferenceCategory;
  value?: PreferenceChoice | undefined;
  onChange: (v: PreferenceChoice) => void;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise p-4">
      <div className="mb-3 flex items-center gap-3">
        <span
          className="flex size-10 items-center justify-center rounded-xl bg-muted text-lg"
          aria-hidden
        >
          <AppIcon name={CATEGORY_EMOJI[category]} className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold leading-snug">{t(`pref_${id}`)}</p>
          <p className="text-[11px] text-muted-foreground">{t(`cat_${category}`)}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={t(`pref_${id}`)}>
        {CHOICES.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={value === c.key}
            onClick={() => onChange(c.key)}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold press active:press-active",
              value === c.key
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-surface text-muted-foreground hover:bg-muted",
            )}
          >
            <c.icon className="size-4" strokeWidth={2.25} aria-hidden />
            {t(c.labelKey)}
          </button>
        ))}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------- PassPhoneScreen */

export function PassPhoneScreen({ player, onReady }: { player: Player; onReady: () => void }) {
  const { t } = useI18n();
  return (
    <div className="animate-rise flex min-h-[70vh] flex-col items-center justify-center gap-6 text-center">
      <div className="relative">
        <div className="absolute inset-0 animate-pulse-soft rounded-full bg-primary/25 blur-2xl" />
        <PlayerBadge player={player} size="lg" className="relative size-24 text-5xl" />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
          <Icons.Lock className="me-1 inline size-4" aria-hidden /> {t("choices_hidden")}
        </p>
        <h1 className="text-2xl font-bold">
          {t("pass_phone_to")} {player.name}
        </h1>
        <p className="text-sm text-muted-foreground">{t("pass_phone_hint")}</p>
      </div>
      <AhButton block onClick={onReady} className="max-w-xs">
        {t("im_ready")}
      </AhButton>
      <p className="text-xs text-muted-foreground">{t("ready_tap")}</p>
    </div>
  );
}

/* ----------------------------------------------------------- GameProgress */

export function GameProgress({ current, total }: { current: number; total: number }) {
  const { t } = useI18n();
  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{t("hub_progress")}</span>
        <span className="tabular-nums">
          {current} / {total} {t("rounds")}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- GameModeCard */

export function GameModeCard({
  id,
  icon,
  playable,
  onPlay,
}: {
  id: string;
  icon: string;
  playable?: boolean;
  onPlay?: () => void;
}) {
  const { t } = useI18n();
  const ModeIcon = iconFor(icon);
  return (
    <Panel className={cn("animate-rise flex items-start gap-3 p-4", !playable && "opacity-90")}>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <ModeIcon className="size-6" strokeWidth={2} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-h3">{t(`mode_${id}`)}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {t(`mode_${id}_desc`)}
        </p>
        {playable ? (
          <AhButton className="mt-3" size="sm" onClick={onPlay}>
            {t("board_play")}
          </AhButton>
        ) : (
          <Pill className="mt-2" tone="muted">
            {t("coming_next_phase")}
          </Pill>
        )}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------ RewardBadge */

export function RewardBadge({
  emoji,
  label,
  unlocked,
}: {
  emoji: string;
  label: string;
  unlocked: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-24 flex-col items-center gap-1 rounded-2xl border border-border p-3 text-center",
        unlocked ? "bg-primary/10" : "bg-surface/40 opacity-60",
      )}
    >
      <span className="text-xl" aria-hidden>
        {unlocked ? (
          <AppIcon name={emoji} className="size-5" />
        ) : (
          <Icons.Lock className="size-4 text-muted-foreground" strokeWidth={2} />
        )}
      </span>
      <span className="text-[11px] font-semibold leading-tight text-muted-foreground">{label}</span>
    </div>
  );
}
