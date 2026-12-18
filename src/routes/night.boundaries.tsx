import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, HelpCircle, RefreshCw, X } from "lucide-react";
import { AhButton, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { BottomNavigation, GameHeader } from "@/components/afterhours/nav";
import {
  BOUNDARIES_SOURCE,
  BOUNDARY_ITEMS,
  CHECKIN_PROMPTS,
} from "@/lib/game/boundaries";
import { useStore } from "@/lib/game/store";
import type { PlayerSlot } from "@/lib/game/types";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/boundaries")({
  head: () => ({
    meta: [
      { title: "حدودنا — AFTER HOURS" },
      {
        name: "description",
        content:
          "نعم / لا / ربما: اكتشفوا حدودكما ورغباتكما المشتركة من غير ضغط، من مصدر مفتوح المصدر.",
      },
    ],
  }),
  component: BoundariesGame,
});

type Answer = "yes" | "no" | "maybe";

function BoundariesGame() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const { state, hydrated } = useStore();
  const [phase, setPhase] = useState<"intro" | "answering" | "summary" | "checkin">("intro");
  const [player, setPlayer] = useState<PlayerSlot>("player1");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<PlayerSlot, Record<string, Answer>>>({
    player1: {},
    player2: {},
  });
  const [checkin, setCheckin] = useState(0);

  const summary = useMemo(() => {
    const both = BOUNDARY_ITEMS.filter(
      (item) => answers.player1[item.id] === "yes" && answers.player2[item.id] === "yes",
    );
    const maybe = BOUNDARY_ITEMS.filter(
      (item) =>
        !both.includes(item) &&
        answers.player1[item.id] !== "no" &&
        answers.player2[item.id] !== "no" &&
        (answers.player1[item.id] === "maybe" || answers.player2[item.id] === "maybe"),
    );
    const respected = BOUNDARY_ITEMS.filter(
      (item) => answers.player1[item.id] === "no" || answers.player2[item.id] === "no",
    );
    return { both, maybe, respected };
  }, [answers]);

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">
          {lang === "ar" ? "بنجهّز اللعبة…" : "Loading game…"}
        </p>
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
              body={
                lang === "ar"
                  ? "ابدأوا ليلة الأول وبعدين ارجعوا للعبة."
                  : "Start a night first, then come back to the game."
              }
              action={
                <AhButton
                  className="mt-2"
                  onClick={() => navigate({ to: state.players ? "/night/setup" : "/setup" })}
                >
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
  const item = BOUNDARY_ITEMS[index];

  const answer = (value: Answer) => {
    if (!item) return;
    setAnswers((prev) => ({
      ...prev,
      [player]: { ...prev[player], [item.id]: value },
    }));
    if (index + 1 < BOUNDARY_ITEMS.length) {
      setIndex(index + 1);
    } else if (player === "player1") {
      setPlayer("player2");
      setIndex(0);
    } else {
      setPhase("summary");
    }
  };

  const restart = () => {
    setAnswers({ player1: {}, player2: {} });
    setPlayer("player1");
    setIndex(0);
    setPhase("intro");
  };

  return (
    <>
      <Screen>
        <GameHeader
          title={lang === "ar" ? "حدودنا" : "Our Boundaries"}
          onExit={() => navigate({ to: "/night" })}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
        />
        <div className="space-y-5">
          {phase === "intro" ? (
            <Panel className="animate-rise space-y-5 text-center">
              <p className="text-h2 leading-relaxed">
                {lang === "ar" ? "نعم / لا / ربما" : "Yes / No / Maybe"}
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "كل واحد يجاوب لوحده بصراحة على ٣٥ بندًا، وبعدين نشوف المشترك بينكم. مفيش أي التزام بتنفيذ أي إجابة، و«لا» مش محتاجة تبرير أبدًا."
                  : "Each of you answers 17 items honestly on your own, then we reveal the overlap. No answer obliges anything, and a “No” never needs justification."}
              </p>
              <div className="grid gap-2">
                <AhButton block onClick={() => setPhase("answering")}>
                  {lang === "ar"
                    ? `ابدأ يا ${players.player1.name}`
                    : `Start, ${players.player1.name}`}
                </AhButton>
                <AhButton variant="outline" block onClick={() => setPhase("checkin")}>
                  {lang === "ar" ? "أسئلة اطمئنان وتوافق" : "Check-in & alignment prompts"}
                </AhButton>
              </div>
            </Panel>
          ) : phase === "answering" && item ? (
            <Panel className="animate-rise space-y-5">
              <p className="text-xs font-bold text-muted-foreground">
                {lang === "ar"
                  ? `دور ${players[player].name} · ${index + 1} من ${BOUNDARY_ITEMS.length}`
                  : `${players[player].name}'s turn · ${index + 1} of ${BOUNDARY_ITEMS.length}`}
              </p>
              <p className="text-h2 leading-relaxed">{lang === "ar" ? item.ar : item.en}</p>
              <div className="grid gap-2">
                <AhButton block onClick={() => answer("yes")}>
                  <Check className="size-4" aria-hidden />
                  {lang === "ar" ? "نعم — مرتاح لكده" : "Yes — comfortable"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => answer("maybe")}>
                  <HelpCircle className="size-4" aria-hidden />
                  {lang === "ar" ? "ربما — فضولي أو محتاج كلام" : "Maybe — curious or unsure"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => answer("no")}>
                  <X className="size-4" aria-hidden />
                  {lang === "ar" ? "لا — مش مناسب ليا" : "No — not for me"}
                </AhButton>
              </div>
            </Panel>
          ) : phase === "summary" ? (
            <div className="space-y-4">
              {[
                {
                  title: lang === "ar" ? "مشترك بينكم — نعم من الطرفين" : "Shared — yes from both",
                  items: summary.both,
                },
                {
                  title: lang === "ar" ? "فيه فضول — يستاهل كلام هادي" : "Curiosity — worth a calm talk",
                  items: summary.maybe,
                },
                {
                  title: lang === "ar" ? "حدود محترمة — لا من طرف واحد على الأقل" : "Respected boundaries — a no from at least one",
                  items: summary.respected,
                },
              ].map((group) => (
                <Panel key={group.title} className="animate-rise space-y-3">
                  <p className="text-h3">
                    {group.title} ({group.items.length})
                  </p>
                  {group.items.length ? (
                    <ul className="list-inside list-disc space-y-1 text-sm leading-relaxed text-muted-foreground">
                      {group.items.map((entry) => (
                        <li key={entry.id}>{lang === "ar" ? entry.ar : entry.en}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {lang === "ar" ? "لا شيء هنا المرة دي." : "Nothing here this time."}
                    </p>
                  )}
                </Panel>
              ))}
              <AhButton block onClick={restart}>
                <RefreshCw className="size-4" aria-hidden />
                {lang === "ar" ? "ابدأوا من جديد" : "Start over"}
              </AhButton>
            </div>
          ) : (
            <Panel className="animate-rise space-y-5">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">
                {lang === "ar" ? "اطمئنان وتوافق" : "Check-in & alignment"}
              </p>
              <p className="text-h2 leading-relaxed">
                {lang === "ar"
                  ? CHECKIN_PROMPTS[checkin % CHECKIN_PROMPTS.length]?.ar
                  : CHECKIN_PROMPTS[checkin % CHECKIN_PROMPTS.length]?.en}
              </p>
              <div className="grid gap-2">
                <AhButton block onClick={() => setCheckin(checkin + 1)}>
                  {lang === "ar" ? "السؤال اللي بعده" : "Next prompt"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => setPhase("intro")}>
                  {lang === "ar" ? "رجوع" : "Back"}
                </AhButton>
              </div>
            </Panel>
          )}
          <p className="text-center text-xs text-muted-foreground">
            {lang === "ar" ? "المصدر: " : "Source: "}
            <a
              className="underline"
              href={BOUNDARIES_SOURCE.url}
              target="_blank"
              rel="noreferrer"
            >
              {BOUNDARIES_SOURCE.name}
            </a>
            {" · "}
            {BOUNDARIES_SOURCE.licence}
          </p>
        </div>
      </Screen>
      <BottomNavigation />
    </>
  );
}
