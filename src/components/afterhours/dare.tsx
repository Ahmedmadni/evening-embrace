import { useState } from "react";
import { CheckCircle2, Crown, Heart, Smile } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { AhButton, Panel, Pill } from "./base";
import { PlayerBadge } from "./game";
import { AppIcon } from "./appIcon";
import type { DareCategory, DareIntensity } from "@/lib/game/dares";
import type { Player, PlayerSlot } from "@/lib/game/types";

/* -------------------------------------------------------------- DareCard */

const CATEGORY_EMOJI: Record<DareCategory, string> = {
  romance: "Flower2",
  fun: "Sparkles",
  connection: "HeartHandshake",
  surprise: "Gift",
  private: "LockKeyhole",
  command: "Crown",
};

export function DareCard({
  eyebrow,
  prompt,
  category,
  intensity,
  points,
}: {
  eyebrow?: string;
  prompt: string;
  category: DareCategory;
  intensity: DareIntensity;
  points: number;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 border-[color:color-mix(in_oklab,var(--level-hot)_35%,transparent)] text-center">
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
          {eyebrow}
        </p>
      ) : null}
      <div className="flex items-center justify-center gap-2">
        <Pill tone="muted">
          <AppIcon name={CATEGORY_EMOJI[category]} className="size-4" /> {t(`cat_${category}`, category)}
        </Pill>
        {points > 0 ? <Pill tone="gold"><Heart className="size-4" aria-hidden /> +{points}</Pill> : null}
      </div>
      <p className="text-lg font-bold leading-snug">{prompt}</p>
    </Panel>
  );
}

/* --------------------------------------------------------------- Actions */

export function DareActions({
  onAccept,
  onPass,
  onRedraw,
  redrawAvailable,
  mode = "dare",
  disabled,
}: {
  onAccept: () => void;
  onPass: () => void;
  onRedraw?: () => void;
  redrawAvailable: boolean;
  /** Command Mode uses "تغيير الحكم" (change the verdict) instead of "تغيير التحدي". */
  mode?: "dare" | "command";
  disabled?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-2">
      <AhButton block disabled={disabled} onClick={onAccept}>
        {t("dare_accept")}
      </AhButton>
      {redrawAvailable && onRedraw ? (
        <AhButton variant="outline" size="md" block disabled={disabled} onClick={onRedraw}>
          {t(mode === "command" ? "dare_command_redraw" : "dare_redraw")}
        </AhButton>
      ) : null}
      <AhButton variant="ghost" size="md" block disabled={disabled} onClick={onPass}>
        {t("dare_pass")}
      </AhButton>
    </div>
  );
}

/* ---------------------------------------------------------------- Result */

export function DareResult({
  completed,
  points,
  boardMode,
  directorMode,
  onNewRound,
  onBackHub,
}: {
  completed: boolean;
  points: number;
  /** True for a board-triggered round: only a single "continue to board" action makes sense. */
  boardMode: boolean;
  /** True for a Director-launched round: only a single "back to the night" action makes sense. */
  directorMode?: boolean;
  onNewRound: () => void;
  onBackHub: () => void;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-4 text-center">
      <div className="flex justify-center">{completed ? <CheckCircle2 className="size-10 text-primary" aria-hidden /> : <Smile className="size-10 text-muted-foreground" aria-hidden />}</div>
      <h2 className="text-xl font-bold">
        {completed ? t("dare_result_completed_title") : t("dare_result_passed_title")}
      </h2>
      {points > 0 ? <Pill tone="gold"><Heart className="size-4" aria-hidden /> +{points}</Pill> : null}
      <div className="grid gap-2 pt-2">
        {boardMode ? (
          <AhButton block onClick={onBackHub}>
            {t("know_me_continue_to_board")}
          </AhButton>
        ) : directorMode ? (
          <AhButton block onClick={onBackHub}>
            {t("director_back_to_director")}
          </AhButton>
        ) : (
          <>
            <AhButton block onClick={onNewRound}>
              {t("dare_new_round")}
            </AhButton>
            <AhButton variant="outline" size="md" block onClick={onBackHub}>
              {t("dare_back_hub")}
            </AhButton>
          </>
        )}
      </div>
    </Panel>
  );
}

/* --------------------------------------------------------- Command Mode */

export function CommandTokenBadge({ player, tokens }: { player: Player; tokens: number }) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface/40 p-2">
      <PlayerBadge player={player} size="sm" />
      <div className="min-w-0">
        <p className="truncate text-xs font-bold">{player.name}</p>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          <Crown className="inline size-4" aria-hidden /> {tokens} {t("dare_command_tokens_label")}
        </p>
      </div>
    </div>
  );
}

export function CommandModeCard({
  players,
  wallets,
  issuerId,
  onSelectIssuer,
}: {
  players: Record<PlayerSlot, Player>;
  wallets: Record<PlayerSlot, { command_tokens: number }>;
  issuerId: PlayerSlot | null;
  onSelectIssuer: (slot: PlayerSlot) => void;
}) {
  const { t } = useI18n();
  const slots: PlayerSlot[] = ["player1", "player2"];
  return (
    <div className="space-y-3">
      <p className="text-center text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
        {t("dare_command_issuer_label")}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {slots.map((slot) => {
          const tokens = wallets[slot].command_tokens;
          return (
            <button
              key={slot}
              type="button"
              disabled={tokens <= 0}
              onClick={() => onSelectIssuer(slot)}
              aria-pressed={issuerId === slot}
              className={cn(
                "surface-card flex flex-col items-center gap-2 rounded-3xl p-4 press active:press-active disabled:opacity-50",
                issuerId === slot ? "border-primary/60 shadow-gold ring-1 ring-primary/40" : "",
              )}
            >
              <PlayerBadge player={players[slot]} size="lg" />
              <p className="text-sm font-bold">{players[slot].name}</p>
              <p className="text-xs font-semibold text-muted-foreground tabular-nums">
                <Crown className="inline size-4" aria-hidden /> {tokens} {t("dare_command_tokens_label")}
              </p>
              {tokens <= 0 ? (
                <p className="text-[10px] font-semibold text-destructive">
                  {t("dare_command_no_tokens")}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* The legacy token-paid Command Mode remains only to finish old persisted rounds safely. */
export function CustomCommandInput({
  onSubmit,
  disabled,
}: {
  onSubmit: (text: string) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("dare_command_custom_placeholder")}
        maxLength={140}
        rows={3}
        className="min-h-24 w-full rounded-2xl border border-border bg-surface/50 p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <AhButton
        block
        disabled={disabled || text.trim().length === 0}
        onClick={() => onSubmit(text)}
      >
        {t("dare_command_submit")}
      </AhButton>
    </div>
  );
}
