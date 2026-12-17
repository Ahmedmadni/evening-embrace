import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Flame, Heart, RefreshCw, SkipForward } from "lucide-react";
import { AhButton, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { BottomNavigation, GameHeader } from "@/components/afterhours/nav";
import { allDares, dareText, type DareCard } from "@/lib/game/dares";
import { allTruthQuestions, truthText, type TruthQuestion } from "@/lib/game/truth";
import { useStore } from "@/lib/game/store";
import type { GameLevel, PlayerSlot } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/truth-dare")({
  head: () => ({
    meta: [
      { title: "حقيقة ولا جرأة؟ — AFTER HOURS" },
      {
        name: "description",
        content: "لعبة حقيقة ولا جرأة للزوجين: أسئلة صراحة وتحديات اختيارية، والرفض دايمًا من غير عقوبة.",
      },
    ],
  }),
  component: TruthDareGame,
});

const LEVEL_MAX_INTENSITY: Record<GameLevel, number> = {
  romantic: 1,
  hot: 2,
  after_hours: 3,
};

type Drawn =
  | { kind: "truth"; card: TruthQuestion }
  | { kind: "dare"; card: DareCard };

function pick<T extends { id: string }>(pool: T[], used: Set<string>): T | null {
  const fresh = pool.filter((item) => !used.has(item.id));
  const source = fresh.length ? fresh : pool;
  if (!source.length) return null;
  return source[Math.floor(Math.random() * source.length)] ?? null;
}

function TruthDareGame() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated, addPoints } = useStore();
  const [turn, setTurn] = useState<PlayerSlot>("player1");
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [used, setUsed] = useState<Set<string>>(new Set());
  const [rounds, setRounds] = useState(0);

  const level: GameLevel = state.session?.game_level ?? "romantic";
  const maxIntensity = LEVEL_MAX_INTENSITY[level];

  const truthPool = useMemo(
    () => allTruthQuestions().filter((q) => q.enabled && q.intensity <= maxIntensity),
    [maxIntensity],
  );
  const darePool = useMemo(
    () => allDares().filter((d) => d.enabled && d.intensity <= maxIntensity),
    [maxIntensity],
  );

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
  const otherName = players[turn === "player1" ? "player2" : "player1"].name;

  const draw = (kind: "truth" | "dare") => {
    const card = kind === "truth" ? pick(truthPool, used) : pick(darePool, used);
    if (!card) return;
    setUsed((prev) => new Set(prev).add(card.id));
    setDrawn(kind === "truth" ? { kind, card: card as TruthQuestion } : { kind, card: card as DareCard });
  };

  const resolve = (done: boolean) => {
    if (done && drawn) {
      addPoints(turn, drawn.kind === "dare" ? drawn.card.rewardPoints : 10);
    }
    setDrawn(null);
    setRounds((r) => r + 1);
    setTurn((t) => (t === "player1" ? "player2" : "player1"));
  };

  return (
    <>
      <Screen>
        <GameHeader
          title={lang === "ar" ? "حقيقة ولا جرأة؟" : "Truth or Dare?"}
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
              {lang === "ar"
                ? `${otherName} يسأل، و${currentName} يختار: حقيقة ولا جرأة؟ الرفض أو التخطي دايمًا من غير نقاط أو عقوبة، وكلمة الأمان توقف أي حاجة فورًا.`
                : `${otherName} asks, ${currentName} chooses: truth or dare? Skipping is always penalty-free, and the safe word stops anything instantly.`}
            </p>
          </Panel>

          {!drawn ? (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => draw("truth")}
                className="surface-card press animate-rise group overflow-hidden rounded-3xl p-0 text-start outline-none transition hover:-translate-y-0.5 hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring active:press-active"
                aria-label={lang === "ar" ? "حقيقة" : "Truth"}
              >
                <span className="grid aspect-[16/9] place-items-center overflow-hidden bg-[#111426]">
                  <Heart className="size-14 text-primary transition duration-300 group-hover:scale-105" aria-hidden />
                </span>
                <span className="block border-t border-border px-4 py-4 text-h3">
                  {lang === "ar" ? "حقيقة" : "Truth"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => draw("dare")}
                className="surface-card press animate-rise group overflow-hidden rounded-3xl p-0 text-start outline-none transition hover:-translate-y-0.5 hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring active:press-active"
                aria-label={lang === "ar" ? "جرأة" : "Dare"}
              >
                <span className="grid aspect-[16/9] place-items-center overflow-hidden bg-[#111426]">
                  <Flame className="size-14 text-primary transition duration-300 group-hover:scale-105" aria-hidden />
                </span>
                <span className="block border-t border-border px-4 py-4 text-h3">
                  {lang === "ar" ? "جرأة" : "Dare"}
                </span>
              </button>
            </div>
          ) : (
            <Panel className="animate-rise space-y-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
                {drawn.kind === "truth"
                  ? lang === "ar" ? "حقيقة" : "Truth"
                  : lang === "ar" ? "جرأة" : "Dare"}
              </p>
              <p className="text-h2 leading-relaxed">
                {drawn.kind === "truth" ? truthText(drawn.card, lang) : dareText(drawn.card, lang)}
              </p>
              {drawn.card.source ? (
                <p className="text-xs text-muted-foreground">
                  {lang === "ar" ? "المصدر: " : "Source: "}
                  {drawn.card.source}
                </p>
              ) : null}
              <div className="grid gap-2">
                <AhButton block onClick={() => resolve(true)}>
                  <Check className="size-4" aria-hidden />
                  {drawn.kind === "truth"
                    ? lang === "ar" ? "جاوبت — الدور اللي بعده" : "Answered — next turn"
                    : lang === "ar" ? "تم التنفيذ — الدور اللي بعده" : "Done — next turn"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => draw(drawn.kind)}>
                  <RefreshCw className="size-4" aria-hidden />
                  {lang === "ar" ? "غيّر البطاقة" : "Change card"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => resolve(false)}>
                  <SkipForward className="size-4" aria-hidden />
                  {lang === "ar" ? "غير موافق — بدون نقاط أو عقوبة" : "Pass — no points, no penalty"}
                </AhButton>
              </div>
            </Panel>
          )}
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}
