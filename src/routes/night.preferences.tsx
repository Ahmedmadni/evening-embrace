import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Screen } from "@/components/afterhours/base";
import { useStore } from "@/lib/game/store";

/** Old links land safely in the hub; the private preference questionnaire is retired. */
export const Route = createFileRoute("/night/preferences")({
  head: () => ({
    meta: [
      { title: "كل الألعاب جاهزة — AFTER HOURS" },
      { name: "description", content: "كل الخيارات متاحة، والموافقة تُطلب وقت ظهور كل اقتراح." },
    ],
  }),
  component: RetiredPreferencesRedirect,
});

function RetiredPreferencesRedirect() {
  const navigate = useNavigate();
  const { state, hydrated, startSession } = useStore();

  useEffect(() => {
    if (!hydrated) return;
    if (!state.players) {
      navigate({ to: "/setup", replace: true });
      return;
    }
    if (!state.session) startSession();
    navigate({ to: "/night", replace: true });
  }, [hydrated, state.players, state.session, startSession, navigate]);

  return (
    <Screen className="flex items-center justify-center">
      <p className="text-sm font-bold text-muted-foreground">كل الخيارات مفعّلة…</p>
    </Screen>
  );
}
