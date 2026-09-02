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
      { title: "جهّزوا الليلة — AFTER HOURS" },
      { name: "description", content: "اختاروا مدة الليلة ومزاجها قبل ما تبدأوا." },
      { property: "og:title", content: "جهّزوا الليلة — AFTER HOURS" },
      { property: "og:description", content: "المدة والمزاج قبل اللعب." },
    ],
  }),
  component: NightSetup,
});

function NightSetup() {
  const { state, hydrated, startSession, setDuration, setLevel, ackAfterHours } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [duration, setDurationDraft] = useState<DurationMode | null>(
    state.session?.duration_mode ?? null,
  );
  const [level, setLevelDraft] = useState<GameLevel | null>(state.session?.game_level ?? null);
  const [warnOpen, setWarnOpen] = useState(false);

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

  const pickLevel = (nextLevel: GameLevel) => {
    setLevelDraft(nextLevel);
    if (nextLevel === "after_hours" && !state.settings.after_hours_ack) setWarnOpen(true);
  };

  const finish = () => {
    if (!duration || !level) return;
    setDuration(duration);
    setLevel(level);
    navigate({ to: "/night/preferences" });
  };

  const arabic = lang === "ar";

  return (
    <Screen>
      <div className="space-y-6">
        <ScreenHeader
          eyebrow={arabic ? `تجهيز الليلة · ${step}/2` : `Night setup · ${step}/2`}
          title={
            arabic
              ? step === 1
                ? "عايزين الليلة تبقى قد إيه؟"
                : "مزاج الليلة إيه؟"
              : step === 1
                ? t("duration_title")
                : t("level_title")
          }
          subtitle={
            arabic
              ? step === 1
                ? "ممكن توقفوا أو تنهوا في أي وقت، حتى لو اخترتوا مدة أطول."
                : "اختاروا المستوى اللي مريح ليكم الليلة؛ مش لازم يبقى نفس اختيار كل مرة."
              : step === 1
                ? t("duration_sub")
                : t("level_sub")
          }
        />

        {step === 1 ? (
          <>
            <DurationSelector value={duration} onChange={setDurationDraft} />
            <AhButton block disabled={!duration} onClick={() => setStep(2)}>
              {arabic ? "التالي" : t("next")}
            </AhButton>
            <AhButton block variant="ghost" size="md" onClick={() => navigate({ to: "/" })}>
              {arabic ? "رجوع" : t("back")}
            </AhButton>
          </>
        ) : (
          <>
            <LevelSelector value={level} onChange={pickLevel} />
            <AhButton block disabled={!level} onClick={finish}>
              {arabic ? "اختيارات كل واحد" : t("go_to_hub")}
            </AhButton>
            <AhButton block variant="ghost" size="md" onClick={() => setStep(1)}>
              {arabic ? "رجوع" : t("back")}
            </AhButton>
          </>
        )}
      </div>

      <ConfirmDialog
        open={warnOpen}
        onOpenChange={setWarnOpen}
        title={arabic ? "المستوى الأعلى" : t("after_hours_warning_title")}
        body={
          arabic
            ? "المستوى ده ما يدخلش منه أي اختيار غير اللي مناسب للطرفين. أي حد يقدر يرفض أو يوقف في أي لحظة من غير عقوبة."
            : t("after_hours_warning_body")
        }
        confirmLabel={arabic ? "فاهمين، نكمل" : t("understood")}
        onConfirm={() => {
          ackAfterHours();
          setWarnOpen(false);
        }}
      />
    </Screen>
  );
}
