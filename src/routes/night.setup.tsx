import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AhButton, ConfirmDialog, Screen, ScreenHeader } from "@/components/afterhours/base";
import { DurationSelector, LevelSelector } from "@/components/afterhours/game";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { DurationMode, GameLevel } from "@/lib/game/types";

export const Route = createFileRoute("/night/setup")({
  head: () => ({
    meta: [
      { title: "إعداد الليلة — AFTER HOURS" },
      { name: "description", content: "اختارا مدة الليلة ومستوى الجرأة قبل بدء الجلسة." },
      { property: "og:title", content: "إعداد الليلة — AFTER HOURS" },
      { property: "og:description", content: "المدة ومستوى الليلة." },
    ],
  }),
  component: NightSetup,
});

function NightSetup() {
  const { state, hydrated, startSession, setDuration, setLevel, ackAfterHours } = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [duration, setDurationDraft] = useState<DurationMode | null>(
    state.session?.duration_mode ?? null,
  );
  const [level, setLevelDraft] = useState<GameLevel | null>(state.session?.game_level ?? null);
  const [warnOpen, setWarnOpen] = useState(false);

  // Ensure a session container exists for this flow.
  useEffect(() => {
    if (hydrated && state.players && !state.session) startSession();
  }, [hydrated, state.players, state.session, startSession]);

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const pickLevel = (l: GameLevel) => {
    setLevelDraft(l);
    if (l === "after_hours" && !state.settings.after_hours_ack) setWarnOpen(true);
  };

  const finish = () => {
    if (!duration || !level) return;
    setDuration(duration);
    setLevel(level);
    navigate({ to: "/night/preferences" });
  };

  return (
    <Screen>
      <div className="space-y-6">
        <ScreenHeader
          eyebrow={`Game Night — ${step}/2`}
          title={step === 1 ? t("duration_title") : t("level_title")}
          subtitle={step === 1 ? t("duration_sub") : t("level_sub")}
        />

        {step === 1 ? (
          <>
            <DurationSelector value={duration} onChange={setDurationDraft} />
            <AhButton block disabled={!duration} onClick={() => setStep(2)}>
              {t("next")}
            </AhButton>
            <AhButton block variant="ghost" size="md" onClick={() => navigate({ to: "/" })}>
              {t("back")}
            </AhButton>
          </>
        ) : (
          <>
            <LevelSelector value={level} onChange={pickLevel} />
            <AhButton block disabled={!level} onClick={finish}>
              {t("go_to_hub")}
            </AhButton>
            <AhButton block variant="ghost" size="md" onClick={() => setStep(1)}>
              {t("back")}
            </AhButton>
          </>
        )}
      </div>

      <ConfirmDialog
        open={warnOpen}
        onOpenChange={setWarnOpen}
        title={`🖤 ${t("after_hours_warning_title")}`}
        body={t("after_hours_warning_body")}
        confirmLabel={t("understood")}
        onConfirm={() => {
          ackAfterHours();
          setWarnOpen(false);
        }}
      />
    </Screen>
  );
}
