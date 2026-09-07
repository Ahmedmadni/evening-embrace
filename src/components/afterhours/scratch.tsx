import { ImageOff, Layers3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { AhButton, Panel } from "./base";
import { PlayerBadge } from "./game";
import type { Player, PlayerSlot } from "@/lib/game/types";

/* ---------------------------------------------------------- PlayerSelector */

export function ScratchPlayerSelector({
  players,
  wallets,
  selected,
  onSelect,
}: {
  players: Record<PlayerSlot, Player>;
  wallets: Record<PlayerSlot, { scratch_tokens: number }>;
  selected: PlayerSlot | null;
  onSelect: (slot: PlayerSlot) => void;
}) {
  const { t } = useI18n();
  const slots: PlayerSlot[] = ["player1", "player2"];
  return (
    <div className="grid grid-cols-2 gap-3">
      {slots.map((slot) => {
        const player = players[slot];
        const tokens = wallets[slot].scratch_tokens;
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
            <p className="text-xs font-semibold text-muted-foreground tabular-nums">
              <Layers3 className="inline size-4" aria-hidden /> {tokens} {t("scratch_tokens")}
            </p>
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------- NoTokens */

export function ScratchNoTokens({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise flex flex-col items-center gap-3 py-10 text-center">
      <Layers3 className="size-9 text-primary" aria-hidden />
      <p className="font-semibold text-foreground">{t("scratch_no_tokens_title")}</p>
      <AhButton variant="outline" size="md" onClick={onBack}>
        {t("position_back_hub")}
      </AhButton>
    </Panel>
  );
}

/* ----------------------------------------------------------- Load error */

export function ScratchLoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3 p-5 text-center">
      <ImageOff className="mx-auto size-9 text-muted-foreground" aria-hidden />
      <p className="text-sm font-semibold text-destructive">{t("scratch_load_error")}</p>
      <AhButton size="md" onClick={onRetry}>
        {t("position_pick_another")}
      </AhButton>
    </Panel>
  );
}

/* ------------------------------------------------------------ ResumeHint */

export function ScratchResumeHint() {
  const { t } = useI18n();
  return (
    <p className="text-center text-xs font-semibold text-muted-foreground">
      {t("scratch_resume_hint")}
    </p>
  );
}
