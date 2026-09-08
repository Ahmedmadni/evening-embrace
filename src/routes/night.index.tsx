import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, Dice5, Gavel, Handshake, HeartHandshake, Images, Layers3, Link2, LockKeyhole, MoonStar, Radio, Sparkles, Target } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
  SectionTitle,
} from "@/components/afterhours/base";
import { GameHelpHoldIcon } from "@/components/afterhours/gameHelpHold";
import { GameProgress, ScoreDisplay, WalletBar } from "@/components/afterhours/game";
import { MixedCardNight } from "@/components/afterhours/mixedCardNight";
import { LocalSharedGameNight } from "@/components/afterhours/localSharedGameNight";
import { WinnerRewardPicker } from "@/components/afterhours/winnerRewardPicker";
import { BottomNavigation, GameHeader } from "@/components/afterhours/nav";
import type { GameHelpId } from "@/lib/game/gameHelp";
import type { LocalSharedGameId } from "@/lib/game/localSharedGames";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/")({
  head: () => ({
    meta: [
      { title: "ليلتنا — AFTER HOURS" },
      { name: "description", content: "اختاروا لعبة أو سيبوا ليلتنا ترتب الجولات تلقائيًا." },
      { property: "og:title", content: "ليلتنا — AFTER HOURS" },
      { property: "og:description", content: "ليلة لعب خاصة ليكم انتوا الاتنين." },
    ],
  }),
  component: NightHub,
});

type CoreRoute = "/night/board" | "/night/know-me" | "/night/dare";
type CardNightMode = "position" | "command" | "mixed";

const HELP_BY_ROUTE: Record<CoreRoute, GameHelpId> = {
  "/night/board": "board",
  "/night/know-me": "know_me",
  "/night/dare": "dare",
};

function openGame(navigate: ReturnType<typeof useNavigate>, route: CoreRoute) {
  switch (route) {
    case "/night/board":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night" } });
      break;
    case "/night/know-me":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night", player: null } });
      break;
    case "/night/dare":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night", player: null } });
      break;
  }
}

function NightHub() {
  const { state, hydrated, pauseSession, activateSession, completeSession } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [cardNightMode, setCardNightMode] = useState<CardNightMode | null>(null);
  const [sharedGameMode, setSharedGameMode] = useState<LocalSharedGameId | null>(null);
  const { session, players, wallets } = state;
  const winnerSlot = session?.winner_player_id
    ? session.winner_player_id === players?.player1.id || session.winner_player_id === "player1"
      ? "player1"
      : session.winner_player_id === players?.player2.id || session.winner_player_id === "player2"
        ? "player2"
        : null
    : null;

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!session || !players) {
    return (
      <>
        <Screen>
          <div className="pt-16">
          <h1 className="sr-only">ليلتنا — AFTER HOURS</h1>
            <EmptyState
              emoji="Moon"
              title={lang === "ar" ? "مفيش ليلة شغالة دلوقتي" : t("no_session")}
              body={lang === "ar" ? "ابدأوا ليلة جديدة واختاروا مزاجكم الأول." : t("no_session_sub")}
              action={
                <AhButton
                  className="mt-2"
                  onClick={() => navigate({ to: players ? "/night/setup" : "/setup" })}
                >
                  {lang === "ar" ? "ابدأوا ليلة" : t("start_new_night")}
                </AhButton>
              }
            />
          </div>
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  if (cardNightMode === "mixed") {
    return (
      <>
        <Screen>
          <GameHeader helpGameId="mixed" title={lang === "ar" ? "ليلة الكروت · مكس" : "Card Night · Mixed"} exitLabel={lang === "ar" ? "رجوع" : "Back"} onExit={() => setCardNightMode(null)} />
          <MixedCardNight appState={state} onExit={() => setCardNightMode(null)} />
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  if (sharedGameMode) {
    return (
      <>
        <Screen>
          <LocalSharedGameNight
            gameId={sharedGameMode}
            appState={state}
            lang={lang}
            onExit={() => setSharedGameMode(null)}
          />
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  const coreGames: { route: CoreRoute; title: string; body: string; Icon: typeof Dice5 }[] = [
    {
      route: "/night/board",
      title: lang === "ar" ? "لعبة السهرة" : "Couple Board",
      body: lang === "ar" ? "نرد وقطعتين لكل واحد ومفاجآت على الطريق." : "Race across the board together.",
      Icon: Dice5,
    },
    {
      route: "/night/know-me",
      title: lang === "ar" ? "اعرفني" : "Know Me",
      body: lang === "ar" ? "شوفوا مين فعلًا عارف اختيارات الطرف التاني." : "Guess your partner’s answer.",
      Icon: HeartHandshake,
    },
    {
      route: "/night/dare",
      title: lang === "ar" ? "تحديات" : "Dares",
      body: lang === "ar" ? "تحديات اختيارية، والرفض دايمًا من غير عقوبة." : "Consent-first challenges.",
      Icon: Target,
    },
  ];

  const sharedGames: {
    gameId: LocalSharedGameId;
    title: string;
    body: string;
    Icon: typeof Dice5;
  }[] = [
    {
      gameId: "secret_sequence",
      title: lang === "ar" ? "التسلسل السري" : "Secret Sequence",
      body: lang === "ar"
        ? "كل واحد يبني خطة من 3 مراحل سرًا؛ لا يدخل التسلسل المشترك إلا الاختيار المتطابق."
        : "Build private three-stage plans; only matched votes join the shared sequence.",
      Icon: LockKeyhole,
    },
    {
      gameId: "midnight_draft",
      title: lang === "ar" ? "اختيارات منتصف الليل" : "Midnight Draft",
      body: lang === "ar"
        ? "3 جولات: اختار بطاقة في السر ومرّر الباقي لشريكك، والتخطي من غير عقوبة."
        : "Three private-pick rounds; pass the remaining pack with penalty-free skips.",
      Icon: MoonStar,
    },
    {
      gameId: "intimacy_sync",
      title: lang === "ar" ? "تناغم القرب" : "Intimacy Sync",
      body: lang === "ar"
        ? "5 جولات واختياران سريان بمهلة 15 ثانية؛ التطابق يرفع المؤشر فقط."
        : "Five timed private-choice rounds; matches raise the for-fun sync score.",
      Icon: Radio,
    },
    {
      gameId: "secret_auction",
      title: lang === "ar" ? "المزاد السري" : "Secret Auction",
      body: lang === "ar"
        ? "5 جولات و100 رقاقة لكل طرف؛ زايدوا في السر أو اختاروا No Bid."
        : "Five private-bid rounds with 100 chips each and an always-available No Bid.",
      Icon: Gavel,
    },
    {
      gameId: "the_deal",
      title: lang === "ar" ? "الصفقة" : "The Deal",
      body: lang === "ar"
        ? "5 بطاقات سرية لكل طرف: اكشفوا القيم فقط وتفاوضوا على التبديل في 5 جولات."
        : "Five private cards each; reveal values only and negotiate swaps across five rounds.",
      Icon: Handshake,
    },
    {
      gameId: "chain_reaction",
      title: lang === "ar" ? "سلسلة التفاعل" : "Chain Reaction",
      body: lang === "ar"
        ? "ابنوا سلسلة مشتركة وارفعوا المعامل، ثم اختاروا سرًا Cash Out أو Continue."
        : "Build a shared combo, raise the multiplier, then privately choose Cash Out or Continue.",
      Icon: Link2,
    },
    {
      gameId: "midnight_memory",
      title: lang === "ar" ? "ذاكرة منتصف الليل" : "Midnight Memory",
      body: lang === "ar"
        ? "شبكة 4×4: طابقوا البطاقات واجمعوا النقاط والقوى وبطاقات الوضعيات النهائية."
        : "Match a 4×4 grid to collect points, powers, and final Position rewards.",
      Icon: Images,
    },
    {
      gameId: "double_or_nothing",
      title: lang === "ar" ? "ضاعف أو لا شيء" : "Double or Nothing",
      body: lang === "ar"
        ? "5 مواجهات بنرد وModifier سري وRisk أو Safe وFire Tokens لإعادة الرمية."
        : "Five dice matches with private modifiers, Risk or Safe, and Fire Token rerolls.",
      Icon: Dice5,
    },
    {
      gameId: "crossroads",
      title: lang === "ar" ? "مفترق الطرق" : "Crossroads",
      body: lang === "ar"
        ? "5 مفترقات باختيارات سرية؛ التطابق يصنع الطريق والاختلاف يعبر جسرًا آمنًا بلا خسارة."
        : "Five private-choice crossroads; matches choose the path and mismatches take a safe bridge.",
      Icon: Link2,
    },
    {
      gameId: "the_vault",
      title: lang === "ar" ? "الخزنة" : "The Vault",
      body: lang === "ar"
        ? "افتحوا ثلاثة أقفال تعاونية: شفرة مشتركة، نرد، ثم مفتاح سري متطابق."
        : "Open three cooperative locks: a shared code, server dice, then a matching secret key.",
      Icon: LockKeyhole,
    },
    {
      gameId: "midnight_heist",
      title: lang === "ar" ? "سرقة منتصف الليل" : "Midnight Heist",
      body: lang === "ar"
        ? "أربع مراحل ألغاز غير متماثلة؛ مرشد يرى الدليل ومنفّذ يتصرف، ثم تتبدل الأدوار."
        : "Four asymmetric puzzle stages where a Guide sees the clue, an Operative acts, and roles alternate.",
      Icon: Target,
    },
  ];

  const chooseCardMode = (mode: CardNightMode) => {
    setCardNightMode(mode);
    if (mode === "position") {
      navigate({ to: "/night/positions", search: { returnTo: "/night" } });
    } else if (mode === "command") {
      navigate({ to: "/night/commands" });
    }
  };

  return (
    <>
      <Screen>
        <div className="space-y-6">
          <header className="animate-rise">
            <p className="text-caption">AFTER HOURS</p>
            <h1 className="text-h2 text-foreground">{lang === "ar" ? "ليلتنا" : "Our Night"}</h1>
          </header>

          <Panel className="animate-rise space-y-4">
            <div className="flex items-center gap-3">
              <ScoreDisplay player={players.player1} score={session.scores.player1} />
              <span className="shrink-0 text-xs font-bold text-muted-foreground">
                {lang === "ar" ? "سوا" : t("vs")}
              </span>
              <ScoreDisplay player={players.player2} score={session.scores.player2} align="end" />
            </div>
            <GameProgress current={session.current_round} total={session.total_rounds} />
            <p className="text-xs text-muted-foreground">
              {lang === "ar"
                ? `${session.mutual_preference_ids.length} اختيار متفق عليه داخل الليلة`
                : `${session.mutual_preference_ids.length} mutual choices tonight`}
            </p>
          </Panel>

          {winnerSlot ? (
            <WinnerRewardPicker
              sessionId={session.id}
              winner={winnerSlot}
              player1Name={players.player1.name}
              player2Name={players.player2.name}
            />
          ) : null}

          <div className="relative animate-rise">
            <button
              type="button"
              onClick={() => navigate({ to: "/night/play" })}
              className="press active:press-active flex w-full items-center gap-4 rounded-2xl bg-primary p-5 pe-16 text-start shadow-elegant outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15 text-primary-foreground">
                <Sparkles className="size-7" strokeWidth={2} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-h3 text-primary-foreground">
                  {lang === "ar" ? "سيبوا ليلتنا تختار" : "Let the night choose"}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-primary-foreground/75">
                  {lang === "ar" ? "هنبدّل بين الألعاب والجولات تلقائيًا من غير ما تحتاروا." : t("start_game_night_sub")}
                </span>
              </span>
            </button>
            <GameHelpHoldIcon gameId="director" lang={lang} className="absolute end-4 top-4 border-primary-foreground/30 bg-primary-foreground/15 text-primary-foreground" />
          </div>

          <section>
            <SectionTitle>{lang === "ar" ? "اختاروا لعبة" : t("game_modes")}</SectionTitle>
            <div className="grid gap-3">
              {coreGames.map(({ route, title, body, Icon }) => (
                <Panel key={route} className="animate-rise flex items-start gap-3 p-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-6" strokeWidth={2} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-h3">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
                    <AhButton className="mt-3" size="sm" onClick={() => openGame(navigate, route)}>
                      {lang === "ar" ? "العب" : t("board_play")}
                    </AhButton>
                  </div>
                  <GameHelpHoldIcon gameId={HELP_BY_ROUTE[route]} lang={lang} compact />
                </Panel>
              ))}

              <Panel className="animate-rise space-y-4 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-coral/12 text-coral-strong">
                    <Layers3 className="size-6" strokeWidth={2} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-h3">{lang === "ar" ? "ليلة الكروت" : "Card Night"}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {lang === "ar"
                        ? "اختاروا الليلة تبقى وضعيات، أحكام، أو مكس بينهم. كل اختيار له نفس قواعد عدم التكرار والتاريخ."
                        : "Choose positions, commands, or a mixed queue."}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => chooseCardMode("position")}
                      className="press flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-surface px-2 pt-7 text-xs font-bold"
                    >
                      <Images className="size-5 text-coral-strong" />
                      {lang === "ar" ? "وضعيات" : "Positions"}
                    </button>
                    <GameHelpHoldIcon gameId="positions" lang={lang} compact className="absolute end-1.5 top-1.5" />
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => chooseCardMode("command")}
                      className="press flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-border bg-surface px-2 pt-7 text-xs font-bold"
                    >
                      <Crown className="size-5 text-plum" />
                      {lang === "ar" ? "أحكام" : "Commands"}
                    </button>
                    <GameHelpHoldIcon gameId="commands" lang={lang} compact className="absolute end-1.5 top-1.5" />
                  </div>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => chooseCardMode("mixed")}
                      className="press flex min-h-24 w-full flex-col items-center justify-center gap-2 rounded-xl border border-coral/40 bg-coral/8 px-2 pt-7 text-xs font-bold text-coral-strong"
                    >
                      <Layers3 className="size-5" />
                      {lang === "ar" ? "مكس" : "Mixed"}
                    </button>
                    <GameHelpHoldIcon gameId="mixed" lang={lang} compact className="absolute end-1.5 top-1.5" />
                  </div>
                </div>
              </Panel>
            </div>
          </section>

          <section>
            <SectionTitle>{lang === "ar" ? "ألعاب مشتركة على نفس الهاتف" : "Pass-the-phone games"}</SectionTitle>
            <div className="grid gap-3">
              {sharedGames.map(({ gameId, title, body, Icon }) => (
                <Panel key={gameId} className="animate-rise flex items-start gap-3 p-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-plum/10 text-plum">
                    <Icon className="size-6" strokeWidth={2} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-h3">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
                    <AhButton className="mt-3" size="sm" onClick={() => setSharedGameMode(gameId)}>
                      {lang === "ar" ? "العب محليًا" : "Play locally"}
                    </AhButton>
                  </div>
                  <GameHelpHoldIcon gameId={gameId} lang={lang} compact />
                </Panel>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle>{lang === "ar" ? "الرصيد" : t("wallet")}</SectionTitle>
            <div className="grid gap-3">
              <Panel className="space-y-2 p-3">
                <p className="text-xs font-bold">{players.player1.name}</p>
                <WalletBar wallet={wallets.player1} compact />
              </Panel>
              <Panel className="space-y-2 p-3">
                <p className="text-xs font-bold">{players.player2.name}</p>
                <WalletBar wallet={wallets.player2} compact />
              </Panel>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3">
            {session.status === "active" ? (
              <AhButton variant="outline" size="md" block onClick={pauseSession}>
                {lang === "ar" ? "وقف مؤقت" : t("pause_session")}
              </AhButton>
            ) : (
              <AhButton variant="outline" size="md" block onClick={activateSession}>
                {lang === "ar" ? "كمّل الليلة" : t("continue_game")}
              </AhButton>
            )}
            <AhButton variant="danger" size="md" block onClick={() => setConfirmEnd(true)}>
              {lang === "ar" ? "انهوا الليلة" : t("end_session")}
            </AhButton>
          </div>
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title={lang === "ar" ? "متأكدين إنكم عايزين تنهوا الليلة؟" : t("end_session_confirm")}
        body={lang === "ar" ? "الجلسة الحالية هتتقفل وتقدروا تبدأوا ليلة جديدة بعدين." : t("end_session_body")}
        confirmLabel={lang === "ar" ? "إنهاء الليلة" : t("end_session")}
        onConfirm={() => {
          completeSession();
          setConfirmEnd(false);
          navigate({ to: "/" });
        }}
      />
      <BottomNavigation />
    </>
  );
}
