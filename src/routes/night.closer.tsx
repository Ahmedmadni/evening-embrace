import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, HeartHandshake, RefreshCw, SkipForward } from "lucide-react";
import { AhButton, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { BottomNavigation, GameHeader } from "@/components/afterhours/nav";
import { CLOSER_MODES, CLOSER_SOURCE, type CloserItem, type CloserMode } from "@/lib/game/closerPack";
import { useStore } from "@/lib/game/store";
import type { PlayerSlot } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/closer")({
  head: () => ({
    meta: [
      { title: "أقرب — AFTER HOURS" },
      {
        name: "description",
        content: "547 سؤالًا ونشاطًا عربيًا وإنجليزيًا للزوجين من مصدر edriso/closer مفتوح المصدر.",
      },
    ],
  }),
  component: CloserGame,
});

function pick(pool: CloserItem[], used: Set<string>): CloserItem | null {
  const fresh = pool.filter((item) => !used.has(item.id));
  const source = fresh.length ? fresh : pool;
  if (!source.length) return null;
  return source[Math.floor(Math.random() * source.length)] ?? null;
}

function CloserGame() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated, addPoints } = useStore();
  const [mode, setMode] = useState<CloserMode | null>(null);
  const [turn, setTurn] = useState<PlayerSlot>("player1");
  const [drawn, setDrawn] = useState<CloserItem | null>(null);
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [rounds, setRounds] = useState(0);

  const pool = useMemo(() => mode?.items ?? [], [mode]);

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{lang === "ar" ? "بنجهّز اللعبة…" : "Loading game…"}</p>
      </Screen>
    );
  }

  if (!state.session || !state.players) {
    return (
      <>
        <Screen>
          <div className="pt-16">
            <EmptyState
              emoji="Moon"
              title={lang === "ar" ? "مفيش ليلة شغالة دلوقتي" : "No active night"}
              body={lang === "ar" ? "ابدأوا ليلة الأول وبعدين ارجعوا للعبة." : "Start a night first, then come back to the game."}
              action={
                <AhButton className="mt-2" onClick={() => navigate({ to: state.players ? "/night/setup" : "/setup" })}>
                  {lang === "ar" ? "ابدأوا ليلة" : "Start a night"}
                </AhButton>
              }
            />
          </div>
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  const players = state.players;
  const currentName = players[turn].name;

  const chooseMode = (next: CloserMode) => {
    setMode(next);
    setDrawn(pick(next.items, used));
  };

  const redraw = () => {
    if (!mode) return;
    setDrawn(pick(pool, used));
  };

  const resolve = (done: boolean) => {
    if (done && drawn) {
      addPoints(turn, 10);
      setUsed((prev) => new Set(prev).add(drawn.id));
    }
    setRounds((r) => r + 1);
    setTurn((t) => (t === "player1" ? "player2" : "player1"));
    if (mode) {
      const nextUsed = done && drawn ? new Set(used).add(drawn.id) : used;
      setDrawn(pick(mode.items, nextUsed));
    }
  };

  return (
    <>
      <Screen>
        <GameHeader
          title={lang === "ar" ? "أقرب" : "Closer"}
          onExit={() => navigate({ to: "/night" })}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
        />
        <div className="space-y-5">
          <Panel className="space-y-2 text-center">
            <p className="text-xs font-bold text-muted-foreground">
              {lang === "ar" ? `الجولة ${rounds + 1}` : `Round ${rounds + 1}`}
            </p>
            <p className="text-h2">
              {lang === "ar" ? `دور ${currentName}` : `${currentName}'s turn`}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {mode
                ? lang === "ar"
                  ? mode.howAr
                  : mode.howEn
                : lang === "ar"
                  ? "اختاروا موضوعًا أو لعبة وابدأوا فورًا. التخطي دايمًا من غير نقاط أو عقوبة."
                  : "Pick a topic or game and start right away. Skipping is always penalty-free."}
            </p>
          </Panel>

          {!mode ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {CLOSER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => chooseMode(m)}
                  className="surface-card press animate-rise group overflow-hidden rounded-3xl p-0 text-start outline-none transition hover:-translate-y-0.5 hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring active:press-active"
                  aria-label={lang === "ar" ? m.titleAr : m.titleEn}
                >
                  <span className="grid aspect-[16/9] place-items-center overflow-hidden bg-[#111426]">
                    <HeartHandshake className="size-14 text-primary transition duration-300 group-hover:scale-105" aria-hidden />
                  </span>
                  <span className="block border-t border-border px-4 py-4 text-h3">
                    {lang === "ar" ? m.titleAr : m.titleEn}
                  </span>
                </button>
              ))}
            </div>
          ) : drawn ? (
            <Panel className="animate-rise space-y-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
                {lang === "ar" ? mode.titleAr : mode.titleEn}
              </p>
              <p className="text-h2 leading-relaxed">{lang === "ar" ? drawn.ar : drawn.en}</p>
              {(lang === "ar" ? drawn.subAr : drawn.subEn) ? (
                <p className="text-sm leading-relaxed text-muted-foreground">{lang === "ar" ? drawn.subAr : drawn.subEn}</p>
              ) : null}
              <p className="text-xs text-muted-foreground">
                {lang === "ar" ? "المصدر: " : "Source: "}
                <a className="underline" href={CLOSER_SOURCE.url} target="_blank" rel="noreferrer">{CLOSER_SOURCE.name}</a>
                {" · "}{CLOSER_SOURCE.licence}
              </p>
              <div className="grid gap-2">
                <AhButton block onClick={() => resolve(true)}>
                  <Check className="size-4" aria-hidden />
                  {lang === "ar" ? "تم — الدور اللي بعده" : "Done — next turn"}
                </AhButton>
                <AhButton variant="outline" block onClick={redraw}>
                  <RefreshCw className="size-4" aria-hidden />
                  {lang === "ar" ? "غيّر السؤال" : "Change question"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => resolve(false)}>
                  <SkipForward className="size-4" aria-hidden />
                  {lang === "ar" ? "غير موافق — بدون نقاط أو عقوبة" : "Pass — no points, no penalty"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => { setMode(null); setDrawn(null); }}>
                  {lang === "ar" ? "اختاروا لعبة تانية" : "Pick another game"}
                </AhButton>
              </div>
            </Panel>
          ) : null}
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}
