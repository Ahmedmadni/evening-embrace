import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AhButton, Panel, Screen } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { GAME_MODES } from "@/lib/game/constants";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/engine")({
  head: () => ({
    meta: [
      { title: "Game Engine — AFTER HOURS" },
      { name: "description", content: "الليلة جاهزة؛ الألعاب التفاعلية تأتي في المرحلة التالية." },
      { property: "og:title", content: "Game Engine — AFTER HOURS" },
      { property: "og:description", content: "الأساس جاهز للمرحلة القادمة." },
    ],
  }),
  component: EnginePlaceholder,
});

function EnginePlaceholder() {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <Screen>
      <GameHeader
        title={t("hub_title")}
        exitLabel={t("back")}
        onExit={() => navigate({ to: "/night" })}
      />
      <div className="animate-rise space-y-6 text-center">
        <div className="relative mx-auto flex h-40 w-40 items-center justify-center" aria-hidden>
          <div className="absolute inset-0 animate-pulse-soft rounded-full bg-primary/15 blur-3xl" />
          <div className="absolute size-28 rotate-45 rounded-3xl border border-primary/50" />
          <div className="absolute size-28 rounded-3xl border border-secondary/80" />
          <span className="relative text-3xl">✨</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold">{t("engine_ready_title")}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("engine_ready_body")}</p>
        </div>
        <Panel className="grid grid-cols-5 gap-2">
          {GAME_MODES.map((m) => (
            <div key={m.id} className="flex flex-col items-center gap-1">
              <span className="text-xl" aria-hidden>
                {m.emoji}
              </span>
            </div>
          ))}
        </Panel>
        <AhButton block onClick={() => navigate({ to: "/night" })}>
          {t("go_to_hub")}
        </AhButton>
      </div>
    </Screen>
  );
}
