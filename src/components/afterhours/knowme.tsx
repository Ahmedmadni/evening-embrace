import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { Panel, Pill, AhButton } from "./base";
import { Textarea } from "@/components/ui/textarea";
import type { QuestionCategory, QuestionType } from "@/lib/game/questions";

/* ------------------------------------------------------------ QuestionCard */

const TYPE_EMOJI: Record<QuestionType, string> = {
  free_answer: "✍️",
  preference_choice: "🎯",
  this_or_that: "⚖️",
};

const CATEGORY_ICON: Record<QuestionCategory, string> = {
  romance: "🌹",
  memories: "🕰️",
  preferences: "💭",
  personality: "🪞",
  fun: "✨",
  private: "🔒",
  couple: "💞",
  surprise: "🎁",
};

export function QuestionCard({
  eyebrow,
  prompt,
  type,
  category,
}: {
  eyebrow?: string;
  prompt: string;
  type: QuestionType;
  category: QuestionCategory;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 text-center">
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
          {eyebrow}
        </p>
      ) : null}
      <div className="flex items-center justify-center gap-2">
        <Pill tone="muted">
          {CATEGORY_ICON[category]} {t(`cat_${category}`, category)}
        </Pill>
        <Pill tone="gold">
          {TYPE_EMOJI[type]} {t(`know_me_type_${type}`)}
        </Pill>
      </div>
      <p className="text-lg font-bold leading-snug">{prompt}</p>
    </Panel>
  );
}

/* ------------------------------------------------------- SecretAnswerInput */

export function SecretAnswerInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <Textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={140}
      rows={3}
      autoFocus
      className="min-h-24 rounded-2xl border-border bg-surface/50 !text-base"
    />
  );
}

/* -------------------------------------------------------------- ChoiceGrid */

export function GuessOption({
  label,
  selected,
  disabled,
  onSelect,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "min-h-14 rounded-2xl border px-4 py-3 text-start text-sm font-semibold leading-snug press active:press-active disabled:opacity-60",
        selected
          ? "border-primary/60 bg-primary/15 text-primary shadow-gold"
          : "border-border bg-surface/40 text-foreground hover:border-primary/25",
      )}
    >
      {label}
    </button>
  );
}

export function ChoiceGrid({
  options,
  selected,
  onSelect,
  disabled,
}: {
  options: string[];
  selected: string | null;
  onSelect: (option: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {options.map((option, i) => (
        <GuessOption
          key={`${i}-${option}`}
          label={option}
          selected={selected === option}
          disabled={!!disabled}
          onSelect={() => onSelect(option)}
        />
      ))}
    </div>
  );
}

/* --------------------------------------------------------- ThisOrThatChoice */

export function ThisOrThatChoice({
  options,
  selected,
  onSelect,
  disabled,
}: {
  options: [string, string];
  selected: string | null;
  onSelect: (option: string) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-stretch gap-3">
      {options.map((option, i) => (
        <button
          key={`${i}-${option}`}
          type="button"
          aria-pressed={selected === option}
          disabled={disabled}
          onClick={() => onSelect(option)}
          className={cn(
            "surface-card flex min-h-28 flex-1 items-center justify-center rounded-3xl p-4 text-center text-sm font-bold leading-snug press active:press-active disabled:opacity-60",
            selected === option ? "border-primary/60 shadow-gold ring-1 ring-primary/40" : "",
          )}
        >
          {option}
        </button>
      ))}
      <span className="flex shrink-0 items-center text-xs font-bold uppercase tracking-widest text-muted-foreground">
        {t("know_me_or_word")}
      </span>
    </div>
  );
}

/* -------------------------------------------------------------- ProgressBar */

export function KnowMeProgress({ round }: { round: number }) {
  const { t } = useI18n();
  return (
    <p className="text-center text-xs font-semibold text-muted-foreground">
      {t("know_me_round_label")} {round}
    </p>
  );
}

/* --------------------------------------------------------- PrivateAnswerGuard */

/**
 * Only renders its children once `reveal` flips true. Used to guard the
 * secret answer / correct-answer text so it never lands in the DOM (and
 * can't be seen via back-navigation or dev tools) before the result step.
 */
export function PrivateAnswerGuard({ reveal, children }: { reveal: boolean; children: ReactNode }) {
  if (!reveal) return null;
  return <>{children}</>;
}

/* -------------------------------------------------------------- ResultCard */

export function KnowMeResult({
  correct,
  correctAnswer,
  guesserName,
  answererName,
  guesserPoints,
  answererPoints,
  speedBonus,
  perfectMatch,
}: {
  correct: boolean;
  correctAnswer: string;
  guesserName: string;
  answererName: string;
  guesserPoints: number;
  answererPoints: number;
  speedBonus: boolean;
  perfectMatch: boolean;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-4 text-center">
      <div className="text-4xl">{correct ? "❤️" : "😏"}</div>
      <div className="space-y-1">
        <h2 className="text-xl font-bold">
          {correct ? t("know_me_correct_title") : t("know_me_wrong_title")}
        </h2>
        {correct ? (
          <p className="text-sm text-muted-foreground">{t("know_me_correct_sub")}</p>
        ) : (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{t("know_me_correct_answer_was")}</p>
            <p className="text-base font-bold text-primary">{correctAnswer}</p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        {guesserPoints > 0 ? (
          <Pill tone="gold">
            ❤️ {guesserName} +{guesserPoints}
          </Pill>
        ) : null}
        {answererPoints > 0 ? (
          <Pill tone="gold">
            ❤️ {answererName} +{answererPoints}
          </Pill>
        ) : null}
        {speedBonus ? <Pill tone="success">⚡ {t("know_me_speed_bonus_label")} +10</Pill> : null}
        {perfectMatch ? (
          <Pill tone="success">💞 {t("know_me_perfect_match_label")} +10</Pill>
        ) : null}
      </div>
    </Panel>
  );
}

export function KnowMeExitButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <AhButton variant="ghost" size="sm" onClick={onClick} className="mx-auto">
      {label}
    </AhButton>
  );
}
