import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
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
          <h1 className="text-xl font-bold">{t("age_title")}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("age_body")}</p>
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
    <div className="relative mx-auto flex h-40 w-40 items-center justify-center" aria-hidden>
      <div className="absolute inset-0 animate-pulse-soft rounded-full bg-primary/15 blur-3xl" />
      <div className="absolute size-28 -translate-x-5 rounded-full border border-primary/50" />
      <div className="absolute size-28 translate-x-5 rounded-full border border-secondary/80" />
      <div className="absolute size-2 rounded-full bg-primary shadow-gold" />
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
          <h1 className="text-4xl font-black tracking-[0.18em] text-gold">AFTER HOURS</h1>
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground">
            Just You Two
          </p>
          <p className="pt-4 text-lg font-bold leading-relaxed">{t("welcome_headline")}</p>
          <p className="text-sm text-muted-foreground">{t("welcome_sub")}</p>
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
              <p className="text-sm text-muted-foreground">{t("home_greeting_evening")} 🌙</p>
              <h1 className="text-xl font-black tracking-[0.14em] text-gold">AFTER HOURS</h1>
            </div>
            <WalletBar wallet={wallets.player1} compact />
          </header>

          <Panel className="animate-rise">
            <CoupleHeader
              player1={players.player1}
              player2={players.player2}
              caption={
                <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  {t("vs")}
                </span>
              }
            />
            {!settings.hide_previews ? (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Stat
                  label={t("tonight_level")}
                  value={levelDef ? `${levelDef.emoji} ${t(`level_${levelDef.key}`)}` : "—"}
                />
                <Stat
                  label={t("current_streak")}
                  value={`${couple.streak_nights} ${t("nights")}`}
                />
                <Stat label={t("couple_level")} value={`${t("level")} ${couple.couple_level}`} />
                <Stat label={t("total_games")} value={`${couple.total_games}`} />
              </div>
            ) : null}
          </Panel>

          <div className="space-y-3">
            <AhButton block onClick={onStart}>
              🌙 {t("start_new_night")}
            </AhButton>
            {session ? (
              <Link to={continueTo}>
                <AhButton block variant="outline" size="md">
                  {t("continue_game")}
                </AhButton>
              </Link>
            ) : null}
          </div>

          <section>
            <SectionTitle>{t("tonight")}</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <Link to="/deck">
                <Panel className="h-full">
                  <p className="text-2xl">🔐</p>
                  <p className="mt-2 text-sm font-bold">{t("private_deck_short")}</p>
                  <p className="text-xs text-muted-foreground">{deck.length}</p>
                </Panel>
              </Link>
              <Panel className="h-full">
                <p className="text-2xl">🎲</p>
                <p className="mt-2 text-sm font-bold">{t("last_game")}</p>
                <p className="text-xs text-muted-foreground">
                  {couple.last_game_label
                    ? t(`level_${couple.last_game_label}`)
                    : t("no_last_game")}
                </p>
              </Panel>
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
            <p className="mt-2 text-xs text-muted-foreground">{t("achievements_soon")}</p>
          </section>
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/40 p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-bold">{value}</p>
    </div>
  );
}
