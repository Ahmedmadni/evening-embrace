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
      { title: "اختيارات الليلة — AFTER HOURS" },
      { name: "description", content: "اختاروا مدة الليلة ومزاجها في شاشة واحدة." },
    ],
  }),
  component: NightSetup,
});

function NightSetup() {
  const { state, hydrated, startSession, setDuration, setLevel, ackAfterHours } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();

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

  const arabic = lang === "ar";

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

  return (
    <Screen>
      <div className="space-y-6">
        <ScreenHeader
          eyebrow={arabic ? "اختيارات سريعة" : "Quick choices"}
          title={arabic ? "شكل الليلة" : "Shape your night"}
          subtitle={
            arabic
              ? "المدة والمزاج في شاشة واحدة. تقدروا توقفوا أو تتخطوا أي شيء في أي وقت."
              : "Duration and mood on one screen. You can stop or skip anything at any time."
          }
        />

        <section className="space-y-3">
          <div>
            <h2 className="text-h3">{arabic ? "المدة المناسبة" : "Preferred duration"}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {arabic ? "اختيار تنظيمي فقط، وليس التزامًا." : "A planning aid, never a commitment."}
            </p>
          </div>
          <DurationSelector value={duration} onChange={setDurationDraft} />
        </section>

        <section className="space-y-3 border-t border-border pt-5">
          <div>
            <h2 className="text-h3">{arabic ? "مزاج الليلة" : "Tonight's mood"}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {arabic
                ? "اختاروا المستوى المريح للطرفين."
                : "Choose the level that feels comfortable for both."}
            </p>
          </div>
          <LevelSelector value={level} onChange={pickLevel} />
        </section>

        <AhButton block disabled={!duration || !level} onClick={finish}>
          {arabic ? "متابعة لاختيارات كل طرف" : "Continue to each person's choices"}
        </AhButton>
        <AhButton block variant="ghost" size="md" onClick={() => navigate({ to: "/" })}>
          {arabic ? "العودة للرئيسية" : "Back home"}
        </AhButton>
      </div>

      <ConfirmDialog
        open={warnOpen}
        onOpenChange={setWarnOpen}
        title={arabic ? "المستوى الأعلى" : t("after_hours_warning_title")}
        body={
          arabic
            ? "لن يدخل أي اختيار إلا لو كان مناسبًا للطرفين. أي شخص يقدر يرفض أو يوقف في أي لحظة بدون عقوبة."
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
