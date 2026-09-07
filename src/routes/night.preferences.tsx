import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Heart } from "lucide-react";
import { AhButton, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { PassPhoneScreen, PreferenceCard } from "@/components/afterhours/game";
import { LEVEL_ORDER, PREFERENCE_ITEMS } from "@/lib/game/constants";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import type { PlayerSlot, PreferenceChoice } from "@/lib/game/types";

export const Route = createFileRoute("/night/preferences")({
  head: () => ({
    meta: [
      { title: "اختيارات الليلة — AFTER HOURS" },
      { name: "description", content: "كل لاعب يختار بشكل خاص، ويُحتسب المشترك بينكما فقط." },
      { property: "og:title", content: "اختيارات الليلة — AFTER HOURS" },
      { property: "og:description", content: "اختيارات خاصة ونتيجة متبادلة." },
    ],
  }),
  component: PreferencesFlow,
});

type Phase = "pass1" | "p1" | "pass2" | "p2" | "result";

function PreferencesFlow() {
  const { state, hydrated, setPreferences, activateSession } = useStore();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [phase, setPhase] = useState<Phase>("pass1");
  const [answers, setAnswers] = useState<Record<string, PreferenceChoice>>({});
  const mutualCount = state.session?.mutual_preference_ids.length ?? 0;

  const level = state.session?.game_level ?? "romantic";
  const items = useMemo(
    () => PREFERENCE_ITEMS.filter((i) => LEVEL_ORDER[i.minLevel] <= LEVEL_ORDER[level]),
    [level],
  );

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const players = state.players;
  if (!players || !state.session) {
    return (
      <Screen className="flex min-h-screen flex-col items-center justify-center gap-4 text-center">
        <p className="font-semibold">{t("no_session")}</p>
        <AhButton onClick={() => navigate({ to: "/night/setup" })}>{t("start_new_night")}</AhButton>
      </Screen>
    );
  }

  const finishPlayer = (slot: PlayerSlot) => {
    setPreferences(slot, answers);
    setAnswers({});
    if (slot === "player1") {
      setPhase("pass2");
    } else {
      // setPreferences computes mutual_preference_ids atomically from the
      // session it just built, so the store already holds the correct
      // result by the time this re-renders — no timeout needed.
      setPhase("result");
    }
  };

  if (phase === "pass1" || phase === "pass2") {
    const player = phase === "pass1" ? players.player1 : players.player2;
    return (
      <Screen>
        <PassPhoneScreen
          player={player}
          onReady={() => setPhase(phase === "pass1" ? "p1" : "p2")}
        />
      </Screen>
    );
  }

  if (phase === "p1" || phase === "p2") {
    const slot: PlayerSlot = phase === "p1" ? "player1" : "player2";
    const answered = Object.keys(answers).length;
    return (
      <Screen>
        <div className="space-y-5">
          <ScreenHeader
            eyebrow={players[slot].name}
            title={t("prefs_title")}
            subtitle={t("prefs_sub")}
          />
          <p className="text-xs font-semibold text-muted-foreground">
            {t("answered")} {answered} {t("of")} {items.length}
          </p>
          <div className="grid gap-3">
            {items.map((item) => (
              <PreferenceCard
                key={item.id}
                id={item.id}
                category={item.category}
                value={answers[item.id]}
                onChange={(v) => setAnswers((a) => ({ ...a, [item.id]: v }))}
              />
            ))}
          </div>
          <AhButton block disabled={answered === 0} onClick={() => finishPlayer(slot)}>
            {t("finish_choices")}
          </AhButton>
        </div>
      </Screen>
    );
  }

  return (
    <Screen className="flex min-h-screen flex-col justify-center">
      <div className="animate-rise space-y-6 text-center">
        <div className="relative mx-auto flex size-32 items-center justify-center">
          <div className="absolute inset-0 animate-pulse-soft rounded-full bg-primary/20 blur-2xl" />
          <Heart className="relative size-12 fill-primary text-primary" aria-hidden />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{t("mutual_result_title")}</h1>
          <p className="text-sm text-muted-foreground">{t("mutual_result_sub")}</p>
        </div>
        <Panel>
          {mutualCount > 0 ? (
            <p className="text-lg font-bold text-gold">
              {mutualCount} {t("session_mutuals")}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{t("no_mutual")}</p>
          )}
        </Panel>
        {mutualCount > 0 ? (
          <AhButton
            block
            onClick={() => {
              activateSession();
              navigate({ to: "/night" });
            }}
          >
            {t("go_to_hub")}
          </AhButton>
        ) : (
          <AhButton block variant="outline" onClick={() => setPhase("pass1")}>
            {t("redo_prefs")}
          </AhButton>
        )}
      </div>
    </Screen>
  );
}
