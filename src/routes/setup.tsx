import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { AhButton, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { PlayerBadge } from "@/components/afterhours/game";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";
import { AVATAR_EMOJIS, PLAYER_COLORS, PLAYER_COLOR_CLASS } from "@/lib/game/constants";
import type { PlayerColor } from "@/lib/game/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "إعداد الثنائي — AFTER HOURS" },
      { name: "description", content: "أنشئا ملف الثنائي: الأسماء والرموز والألوان التعريفية." },
      { property: "og:title", content: "إعداد الثنائي — AFTER HOURS" },
      { property: "og:description", content: "أنشئا ملف الثنائي قبل بدء الليلة." },
    ],
  }),
  component: SetupPage,
});

interface Draft {
  name: string;
  emoji: string;
  color: PlayerColor;
}

function SetupPage() {
  const { state, saveCouple, hydrated } = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [p1, setP1] = useState<Draft>({
    name: state.players?.player1.name ?? "",
    emoji: state.players?.player1.emoji ?? "🌙",
    color: state.players?.player1.color ?? "rose",
  });
  const [p2, setP2] = useState<Draft>({
    name: state.players?.player2.name ?? "",
    emoji: state.players?.player2.emoji ?? "🌹",
    color: state.players?.player2.color ?? "wine",
  });

  const valid = p1.name.trim().length > 0 && p2.name.trim().length > 0;

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  return (
    <Screen>
      <div className="space-y-6">
        <ScreenHeader eyebrow="Couple Setup" title={t("setup_title")} subtitle={t("setup_sub")} />

        <PlayerForm label={t("player1")} value={p1} onChange={setP1} />
        <PlayerForm label={t("player2")} value={p2} onChange={setP2} />

        {valid ? (
          <p className="text-center text-lg font-bold">
            {p1.name} ❤️ {p2.name}
          </p>
        ) : null}

        <AhButton
          block
          disabled={!valid}
          onClick={() => {
            saveCouple(
              { name: p1.name.trim(), emoji: p1.emoji, color: p1.color },
              { name: p2.name.trim(), emoji: p2.emoji, color: p2.color },
            );
            navigate({ to: "/" });
          }}
        >
          {t("save_continue")}
        </AhButton>
      </div>
    </Screen>
  );
}

function PlayerForm({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Draft;
  onChange: (d: Draft) => void;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-4">
      <div className="flex items-center gap-3">
        <PlayerBadge
          player={{ id: label, slot: "player1", ...value, name: value.name }}
          size="md"
        />

        <p className="text-sm font-bold uppercase tracking-[0.18em] text-muted-foreground">
          {label}
        </p>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-semibold text-muted-foreground">{t("name_label")}</label>
        <Input
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          placeholder={t("name_placeholder")}
          className="min-h-12 rounded-2xl border-border bg-surface/50 text-base"
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">{t("avatar_label")}</p>
        <div className="flex flex-wrap gap-2">
          {AVATAR_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              aria-pressed={value.emoji === e}
              onClick={() => onChange({ ...value, emoji: e })}
              className={cn(
                "flex size-11 items-center justify-center rounded-2xl border text-lg press active:press-active",
                value.emoji === e
                  ? "border-primary/60 bg-primary/15"
                  : "border-border bg-surface/40",
              )}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">{t("color_label")}</p>
        <div className="flex gap-3">
          {PLAYER_COLORS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-label={c.key}
              aria-pressed={value.color === c.key}
              onClick={() => onChange({ ...value, color: c.key })}
              className={cn(
                "size-9 rounded-full press active:press-active",
                PLAYER_COLOR_CLASS[c.key],
                value.color === c.key
                  ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                  : "ring-1 ring-border",
              )}
            />
          ))}
        </div>
      </div>
    </Panel>
  );
}
