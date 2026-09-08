import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Screen } from "@/components/afterhours/base";
import { useStore } from "@/lib/game/store";

/**
 * Legacy route kept for old bookmarks. Night configuration is now automatic:
 * every built-in category is available and consent happens on each reveal.
 */
export const Route = createFileRoute("/night/setup")({
  head: () => ({
    meta: [
      { title: "تجهيز الليلة — AFTER HOURS" },
      { name: "description", content: "تجهيز تلقائي والانتقال مباشرة إلى الألعاب." },
    ],
  }),
  component: AutomaticNightSetup,
});

function AutomaticNightSetup() {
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
      <p className="text-sm font-bold text-muted-foreground">بنجهّز كل الألعاب…</p>
    </Screen>
  );
}
