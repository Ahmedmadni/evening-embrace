import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Lock, Moon, Play, Dices, Shuffle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { AhButton, Panel, Screen, SectionTitle } from "@/components/afterhours/base";
import { CoupleHeader, RewardBadge, WalletBar } from "@/components/afterhours/game";
import { BottomNavigation } from "@/components/afterhours/nav";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";
import { LEVELS } from "@/lib/game/constants";
import { loadDirectorState } from "@/lib/game/gameDirector";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AFTER HOURS — ليلتكما. لعبتكما. قوانينكما." },
      {
        name: "description",
        content: "تجربة ألعاب زوجية خاصة للبالغين: جلسة ليلية، مستويات، واختيارات متبادلة.",
      },
      { property: "og:title", content: "AFTER HOURS — Just You Two" },
      {
        property: "og:description",
        content: "تجربة ألعاب زوجية خاصة للبالغين: جلسة ليلية، مستويات، واختيارات متبادلة.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { state, hydrated } = useStore();
  const { t } = useI18n();

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!state.settings.age_confirmed) return <AgeGate />;
  if (!state.players) return <Welcome />;
  return <Home />;
}

/* ------------------------------------------------------------- Age gate */

function AgeGate() {
  const { confirmAge } = useStore();
  const { t } = useI18n();
  const [checked, setChecked] = useState(false);

  return (
    <Screen className="flex min-h-screen flex-col justify-center pb-10">
      <div className="animate-rise space-y-6">
        <Emblem />
        <div className="space-y-2 text-center">
          <h1 className="text-h1">{t("age_title")}</h1>
          <p className="text-body text-muted-foreground">{t("age_body")}</p>
        </div>
        <Panel className="flex items-start gap-3">
          <Checkbox
            id="age"
            checked={checked}
            onCheckedChange={(v) => setChecked(v === true)}
            className="mt-0.5 size-6 rounded-md border-border data-[state=checked]:border-primary data-[state=checked]:bg-primary"
          />
          <label htmlFor="age" className="text-sm leading-relaxed">
            {t("age_check")}
          </label>
        </Panel>
        <AhButton block disabled={!checked} onClick={confirmAge}>
          {t("age_continue")}
        </AhButton>
      </div>
    </Screen>
  );
}

/* -------------------------------------------------------------- Welcome */

function Emblem() {
  return (
    <div
      className="relative mx-auto flex size-24 items-center justify-center rounded-2xl bg-primary shadow-elegant"
      aria-hidden
    >
      <Moon className="size-11 text-primary-foreground" strokeWidth={1.75} />
    </div>
  );
}

function Welcome() {
  const { t } = useI18n();
  return (
    <Screen className="flex min-h-screen flex-col justify-between pb-10">
      <div className="flex flex-1 flex-col items-center justify-center gap-7 text-center">
        <Emblem />
        <div className="animate-rise space-y-3">
          <h1 className="text-display text-foreground">AFTER HOURS</h1>
          <p className="text-label uppercase tracking-[0.32em] text-accent">Just You Two</p>
          <p className="pt-4 text-h3 leading-relaxed text-foreground">{t("welcome_headline")}</p>
          <p className="text-body text-muted-foreground">{t("welcome_sub")}</p>
        </div>
      </div>
      <div className="animate-rise space-y-3">
        <Link to="/setup">
          <AhButton block>{t("cta_start_night")}</AhButton>
        </Link>
        <Link to="/setup">
          <AhButton block variant="ghost" size="md">
            {t("cta_continue_session")}
          </AhButton>
        </Link>
      </div>
    </Screen>
  );
}

/* ----------------------------------------------------------------- Home */

function Home() {
  const { state, startSession } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { players, couple, session, deck, achievements, wallets, settings } = state;
  if (!players || !couple) return null;

  const levelDef = LEVELS.find((l) => l.key === (session?.game_level ?? couple.last_game_label));
  const directorState = session ? loadDirectorState(session.id) : null;
  const continueTo =
    directorState && directorState.status !== "completed" ? "/night/play" : "/night";

  const onStart = () => {
    startSession();
    navigate({ to: "/night/setup" });
  };

  return (
    <>
      <Screen>
        <div className="space-y-6">
          <header className="animate-rise flex items-center justify-between">
            <div>
              <p className="text-caption">{t("home_greeting_evening")}</p>
              <h1 className="text-h2 text-foreground">AFTER HOURS</h1>
            </div>
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Moon className="size-5" strokeWidth={1.75} />
            </span>
          </header>

          <section className="surface-card animate-rise rounded-2xl p-5">
            <CoupleHeader
              player1={players.player1}
              player2={players.player2}
              caption={<span className="text-caption uppercase tracking-widest">{t("vs")}</span>}
            />
            {!settings.hide_previews ? (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Stat
                  label={t("tonight_level")}
                  value={levelDef ? t(`level_${levelDef.key}`) : "—"}
                />
                <Stat
                  label={t("current_streak")}
                  value={`${couple.streak_nights} ${t("nights")}`}
                />
                <Stat label={t("couple_level")} value={`${t("level")} ${couple.couple_level}`} />
                <Stat label={t("total_games")} value={`${couple.total_games}`} />
              </div>
            ) : null}
          </section>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={session ? () => navigate({ to: continueTo }) : onStart}
            className="press active:press-active animate-rise flex w-full items-center gap-4 rounded-2xl bg-primary p-5 text-start shadow-elegant outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 text-primary-foreground">
              <Play className="size-6" strokeWidth={2} fill="currentColor" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-h3 text-primary-foreground">
                {session ? t("continue_game") : t("start_new_night")}
              </span>
              <span className="mt-0.5 block text-xs text-primary-foreground/75">
                {session ? t("start_game_night_sub") : t("cta_start_night")}
              </span>
            </span>
          </button>

          {/* Secondary actions */}
          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/night"
              className="surface-card animate-rise flex flex-col gap-2 rounded-2xl p-4"
            >
              <span className="flex size-10 items-center justify-center rounded-lg bg-accent/15 text-accent">
                <Dices className="size-5" strokeWidth={2} />
              </span>
              <span className="text-sm font-bold text-foreground">{t("game_modes")}</span>
            </Link>
            <Link
              to="/deck"
              className="surface-card animate-rise flex flex-col gap-2 rounded-2xl p-4"
            >
              <span className="flex size-10 items-center justify-center rounded-lg bg-berry/15 text-berry">
                <Lock className="size-5" strokeWidth={2} />
              </span>
              <span className="text-sm font-bold text-foreground">{t("private_deck_short")}</span>
              <span className="text-xs text-muted-foreground">{deck.length}</span>
            </Link>
          </div>

          <section>
            <SectionTitle>{t("wallet")}</SectionTitle>
            <WalletBar wallet={wallets.player1} />
          </section>

          <section>
            <SectionTitle>{t("last_game")}</SectionTitle>
            <div className="surface-card flex items-center gap-3 rounded-2xl p-4">
              <span className="flex size-10 items-center justify-center rounded-lg bg-muted text-foreground">
                <Shuffle className="size-5" strokeWidth={2} />
              </span>
              <span className="text-sm text-muted-foreground">
                {couple.last_game_label ? t(`level_${couple.last_game_label}`) : t("no_last_game")}
              </span>
            </div>
          </section>

          <section>
            <SectionTitle>{t("achievements")}</SectionTitle>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {achievements.map((a) => (
                <RewardBadge
                  key={a.id}
                  emoji={a.emoji}
                  label={lang === "ar" ? a.title_ar : a.title_en}
                  unlocked={a.unlocked}
                />
              ))}
            </div>
            <p className="mt-2 text-caption">{t("achievements_soon")}</p>
          </section>
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/60 p-3">
      <p className="text-caption">{label}</p>
      <p className="mt-1 text-sm font-bold text-foreground">{value}</p>
    </div>
  );
}
