import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import * as Icons from "lucide-react";
import { Input } from "@/components/ui/input";
import { IconTile } from "@/components/ui/icon-tile";
import { AhButton, Screen } from "@/components/afterhours/base";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";
import { AVATAR_ICONS, PLAYER_COLORS, PLAYER_COLOR_CLASS } from "@/lib/game/constants";
import type { PlayerColor } from "@/lib/game/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "مين هيلعب؟ — AFTER HOURS" },
      { name: "description", content: "اكتبوا الاسمين واختاروا رمز ولون لكل واحد." },
      { property: "og:title", content: "مين هيلعب؟ — AFTER HOURS" },
      { property: "og:description", content: "جهّزوا الثنائي قبل أول ليلة." },
    ],
  }),
  component: SetupPage,
});

interface Draft {
  name: string;
  icon: string;
  color: PlayerColor;
}

function iconFor(name: string): Icons.LucideIcon {
  return (Icons as unknown as Record<string, Icons.LucideIcon>)[name] ?? Icons.Moon;
}

function SetupPage() {
  const { state, saveCouple, hydrated } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();

  const [p1, setP1] = useState<Draft>({
    name: state.players?.player1.name ?? "",
    icon: AVATAR_ICONS[0],
    color: state.players?.player1.color ?? "rose",
  });
  const [p2, setP2] = useState<Draft>({
    name: state.players?.player2.name ?? "",
    icon: AVATAR_ICONS[2],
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
        <header className="animate-rise space-y-3">
          <p className="text-label tracking-[0.12em] text-accent">AFTER HOURS</p>
          <div className="flex items-center gap-2">
            <span className="h-1.5 flex-1 rounded-full bg-primary" />
            <span className="h-1.5 flex-1 rounded-full bg-muted" />
          </div>
          <h1 className="text-h1 text-foreground">
            {lang === "ar" ? "مين هيلعب الليلة؟" : t("setup_title")}
          </h1>
          <p className="text-body text-muted-foreground">
            {lang === "ar"
              ? "اسمين بس، ومع كل اسم رمز ولون عشان تعرفوا دور مين بسرعة."
              : t("setup_sub")}
          </p>
        </header>

        <PlayerForm label={lang === "ar" ? "الطرف الأول" : t("player1")} value={p1} onChange={setP1} accent="primary" />
        <PlayerForm label={lang === "ar" ? "الطرف التاني" : t("player2")} value={p2} onChange={setP2} accent="accent" />

        {valid ? (
          <div className="animate-rise flex items-center justify-center gap-2 rounded-xl border border-border bg-surface py-3 text-h3 text-foreground">
            <span>{p1.name}</span>
            <Icons.Heart className="size-4 text-accent" fill="currentColor" strokeWidth={0} />
            <span>{p2.name}</span>
          </div>
        ) : null}

        <AhButton
          block
          disabled={!valid}
          onClick={() => {
            saveCouple(
              { name: p1.name.trim(), emoji: iconEmoji(p1.icon), color: p1.color },
              { name: p2.name.trim(), emoji: iconEmoji(p2.icon), color: p2.color },
            );
            navigate({ to: "/" });
          }}
        >
          {lang === "ar" ? "حفظ ونبدأ" : t("save_continue")}
        </AhButton>
      </div>
    </Screen>
  );
}

function iconEmoji(icon: string): string {
  const map: Record<string, string> = {
    Moon: "🌙",
    Sparkles: "✨",
    Heart: "🌹",
    Flame: "🔥",
    Star: "⭐",
    Gem: "💎",
    Crown: "👑",
    Wine: "🍷",
    Music: "🎵",
    Sun: "☀️",
  };
  return map[icon] ?? "🌙";
}

function PlayerForm({
  label,
  value,
  onChange,
  accent,
}: {
  label: string;
  value: Draft;
  onChange: (draft: Draft) => void;
  accent: "primary" | "accent";
}) {
  const { t, lang } = useI18n();
  const PreviewIcon = iconFor(value.icon);

  return (
    <section className="surface-card animate-rise space-y-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-xl text-lg",
            accent === "primary"
              ? "bg-primary text-primary-foreground"
              : "bg-accent text-accent-foreground",
          )}
        >
          <PreviewIcon className="size-6" strokeWidth={2} />
        </span>
        <div>
          <p className="text-label text-muted-foreground">{label}</p>
          <p className="text-h3 text-foreground">{value.name || (lang === "ar" ? "اكتب الاسم" : t("name_placeholder"))}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-label text-muted-foreground">{lang === "ar" ? "الاسم" : t("name_label")}</label>
        <Input
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          placeholder={lang === "ar" ? "اكتب الاسم" : t("name_placeholder")}
          className="h-12 rounded-xl border-input bg-background text-base"
        />
      </div>

      <div className="space-y-1.5">
        <p className="text-label text-muted-foreground">{lang === "ar" ? "الرمز" : t("avatar_label")}</p>
        <div className="grid grid-cols-5 gap-2">
          {AVATAR_ICONS.map((name) => (
            <IconTile
              key={name}
              icon={iconFor(name)}
              selected={value.icon === name}
              onClick={() => onChange({ ...value, icon: name })}
              aria-label={name}
              className="p-2.5"
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-label text-muted-foreground">{lang === "ar" ? "اللون" : t("color_label")}</p>
        <div className="flex gap-3">
          {PLAYER_COLORS.map((color) => (
            <button
              key={color.key}
              type="button"
              aria-label={color.key}
              aria-pressed={value.color === color.key}
              onClick={() => onChange({ ...value, color: color.key })}
              className={cn(
                "press active:press-active relative flex size-10 items-center justify-center rounded-full border-2",
                PLAYER_COLOR_CLASS[color.key],
                value.color === color.key ? "border-foreground" : "border-transparent",
              )}
            >
              {value.color === color.key ? (
                <Icons.Check className="size-4 text-primary-foreground" strokeWidth={3} />
              ) : null}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
