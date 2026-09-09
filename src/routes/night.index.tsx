import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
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

type CoreRoute = "/night/board" | "/night/know-me" | "/night/dare" | "/night/lucky";

const HELP_BY_ROUTE: Record<CoreRoute, GameHelpId> = {
  "/night/board": "board",
  "/night/know-me": "know_me",
  "/night/dare": "dare",
  "/night/lucky": "lucky",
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
    case "/night/lucky":
      navigate({ to: route, search: { source: "standalone", returnTo: "/night", player: null } });
      break;
  }
}

function NightHub() {
  const { state, hydrated, pauseSession, activateSession, completeSession, setWinner } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [confirmEnd, setConfirmEnd] = useState(false);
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

  if (sharedGameMode) {
    return (
      <>
        <Screen>
          <LocalSharedGameNight
            gameId={sharedGameMode}
            appState={state}
            lang={lang}
            onWinner={setWinner}
            onExit={() => setSharedGameMode(null)}
          />
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  const coreGames: { route: CoreRoute; title: string; body: string; illustration: string }[] = [
    {
      route: "/night/lucky",
      title: lang === "ar" ? "لفة وحكم" : "Spin & Dare",
      body: lang === "ar" ? "6 لفات جريئة، زر إيقاف حقيقي، والفائز يختار 3 كروت وضعيات." : "Six bold spins, a real stop button, and three position cards for the winner.",
      illustration: "/assets/illustrations/lucky-wheel.webp",
    },
    {
      route: "/night/board",
      title: lang === "ar" ? "لودو الحب" : "Love Ludo",
      body: lang === "ar" ? "لودو كلاسيكية بأربع قطع لكل واحد ومفاجآت على الطريق." : "Classic four-piece Ludo with surprises along the way.",
      illustration: "/assets/illustrations/ludo-couple.webp",
    },
    {
      route: "/night/know-me",
      title: lang === "ar" ? "تعرفني بجد؟" : "Do You Know Me?",
      body: lang === "ar" ? "شوفوا مين فعلًا عارف اختيارات الطرف التاني." : "Guess your partner’s answer.",
      illustration: "/assets/illustrations/know-me.webp",
    },
    {
      route: "/night/dare",
      title: lang === "ar" ? "ورّيني جرأتك" : "Show Your Nerve",
      body: lang === "ar" ? "تحديات اختيارية، والرفض دايمًا من غير عقوبة." : "Consent-first challenges.",
      illustration: "/assets/illustrations/dare.webp",
    },
  ];

  const sharedGames: {
    gameId: LocalSharedGameId;
    title: string;
    body: string;
    illustration: string;
  }[] = [
    {
      gameId: "secret_sequence",
      title: lang === "ar" ? "خطتنا السرية" : "Our Secret Plan",
      body: lang === "ar"
        ? "كل واحد يبني خطة من 3 مراحل سرًا؛ لا يدخل التسلسل المشترك إلا الاختيار المتطابق."
        : "Build private three-stage plans; only matched votes join the shared sequence.",
      illustration: "/assets/illustrations/secret-games.webp",
    },
    {
      gameId: "midnight_draft",
      title: lang === "ar" ? "اختار وخبّي" : "Pick & Hide",
      body: lang === "ar"
        ? "3 جولات: اختار بطاقة في السر ومرّر الباقي لشريكك، والتخطي من غير عقوبة."
        : "Three private-pick rounds; pass the remaining pack with penalty-free skips.",
      illustration: "/assets/illustrations/midnight-draft.webp",
    },
    {
      gameId: "intimacy_sync",
      title: lang === "ar" ? "إحنا شبه بعض؟" : "Are We in Sync?",
      body: lang === "ar"
        ? "5 جولات واختياران سريان بمهلة 15 ثانية؛ التطابق يرفع المؤشر فقط."
        : "Five timed private-choice rounds; matches raise the for-fun sync score.",
      illustration: "/assets/illustrations/intimacy-sync.webp",
    },
    {
      gameId: "secret_auction",
      title: lang === "ar" ? "مين هيدفع أكتر؟" : "Who Bids More?",
      body: lang === "ar"
        ? "5 جولات و100 رقاقة لكل طرف؛ زايدوا في السر أو اختاروا No Bid."
        : "Five private-bid rounds with 100 chips each and an always-available No Bid.",
      illustration: "/assets/illustrations/secret-auction.webp",
    },
    {
      gameId: "the_deal",
      title: lang === "ar" ? "نتفق ولا نبدّل؟" : "Deal or Swap?",
      body: lang === "ar"
        ? "5 بطاقات سرية لكل طرف: اكشفوا القيم فقط وتفاوضوا على التبديل في 5 جولات."
        : "Five private cards each; reveal values only and negotiate swaps across five rounds.",
      illustration: "/assets/illustrations/the-deal.webp",
    },
    {
      gameId: "chain_reaction",
      title: lang === "ar" ? "كمّل ولا أوقف؟" : "Keep Going?",
      body: lang === "ar"
        ? "ابنوا سلسلة مشتركة وارفعوا المعامل، ثم اختاروا سرًا Cash Out أو Continue."
        : "Build a shared combo, raise the multiplier, then privately choose Cash Out or Continue.",
      illustration: "/assets/illustrations/chain-reaction.webp",
    },
    {
      gameId: "midnight_memory",
      title: lang === "ar" ? "فاكر ولا لأ؟" : "Do You Remember?",
      body: lang === "ar"
        ? "شبكة 4×4: طابقوا البطاقات واجمعوا النقاط والقوى وبطاقات الوضعيات النهائية."
        : "Match a 4×4 grid to collect points, powers, and final Position rewards.",
      illustration: "/assets/illustrations/midnight-memory.webp",
    },
    {
      gameId: "double_or_nothing",
      title: lang === "ar" ? "يا تكسب يا تخسر" : "Win It or Lose It",
      body: lang === "ar"
        ? "5 مواجهات بنرد وModifier سري وRisk أو Safe وFire Tokens لإعادة الرمية."
        : "Five dice matches with private modifiers, Risk or Safe, and Fire Token rerolls.",
      illustration: "/assets/illustrations/double-or-nothing.webp",
    },
    {
      gameId: "crossroads",
      title: lang === "ar" ? "هتختار إيه؟" : "Which One?",
      body: lang === "ar"
        ? "5 مفترقات باختيارات سرية؛ التطابق يصنع الطريق والاختلاف يعبر جسرًا آمنًا بلا خسارة."
        : "Five private-choice crossroads; matches choose the path and mismatches take a safe bridge.",
      illustration: "/assets/illustrations/crossroads.webp",
    },
    {
      gameId: "the_vault",
      title: lang === "ar" ? "افتح الخزنة" : "Crack the Vault",
      body: lang === "ar"
        ? "افتحوا ثلاثة أقفال تعاونية: شفرة مشتركة، نرد، ثم مفتاح سري متطابق."
        : "Open three cooperative locks: a shared code, server dice, then a matching secret key.",
      illustration: "/assets/illustrations/the-vault.webp",
    },
    {
      gameId: "midnight_heist",
      title: lang === "ar" ? "المهمة السرية" : "The Secret Mission",
      body: lang === "ar"
        ? "أربع مراحل ألغاز غير متماثلة؛ مرشد يرى الدليل ومنفّذ يتصرف، ثم تتبدل الأدوار."
        : "Four asymmetric puzzle stages where a Guide sees the clue, an Operative acts, and roles alternate.",
      illustration: "/assets/illustrations/midnight-heist.webp",
    },
  ];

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
              <img
                src="/assets/illustrations/night-hub.webp"
                alt=""
                className="h-24 w-28 shrink-0 object-contain drop-shadow-xl"
                aria-hidden
              />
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
              {coreGames.map(({ route, title, body, illustration }) => (
                <Panel key={route} className="animate-rise relative overflow-hidden p-0">
                  <div className="h-44 overflow-hidden bg-gradient-to-br from-[#07162e] via-[#23142b] to-[#4b102a]">
                    <img src={illustration} alt="" className="size-full object-contain" aria-hidden />
                  </div>
                  <div className="p-4 pe-14">
                    <p className="text-h3">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
                    <AhButton className="mt-3" size="sm" onClick={() => openGame(navigate, route)}>
                      {lang === "ar" ? "العب" : t("board_play")}
                    </AhButton>
                  </div>
                  <GameHelpHoldIcon gameId={HELP_BY_ROUTE[route]} lang={lang} compact className="absolute end-3 top-3 border-white/25 bg-black/35 text-white backdrop-blur" />
                </Panel>
              ))}

              <Panel className="animate-rise relative overflow-hidden p-0">
                <div className="h-44 overflow-hidden bg-gradient-to-br from-[#07162e] via-[#23142b] to-[#4b102a]">
                  <img src="/assets/illustrations/card-deck.webp" alt="" className="size-full object-contain" aria-hidden />
                </div>
                <div className="p-4 pe-14">
                  <p className="text-h3">
                    {lang === "ar" ? "كروت القرب" : "Close-Up Cards"}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {lang === "ar"
                      ? "لعبة مستقلة: اسحبوا كروت وضعيات بدون خلطها بالأحكام. كل كارت اقتراح يحتاج موافقة جديدة."
                      : "A standalone position-card game, separate from command rewards. Every card is only a suggestion."}
                  </p>
                  <AhButton
                    className="mt-3"
                    size="sm"
                    onClick={() => navigate({ to: "/night/positions", search: { returnTo: "/night" } })}
                  >
                    {lang === "ar" ? "ابدأ اللعبة" : "Start game"}
                  </AhButton>
                </div>
                <GameHelpHoldIcon gameId="positions" lang={lang} compact className="absolute end-3 top-3 border-white/25 bg-black/35 text-white backdrop-blur" />
              </Panel>
            </div>
          </section>

          <section>
            <SectionTitle>{lang === "ar" ? "ألعاب للاتنين على نفس الهاتف" : "Two-player phone games"}</SectionTitle>
            <div className="grid gap-3">
              {sharedGames.map(({ gameId, title, body, illustration }) => (
                <Panel key={gameId} className="animate-rise relative overflow-hidden p-0">
                  <div className="h-40 overflow-hidden bg-gradient-to-br from-[#07162e] via-[#23142b] to-[#4b102a]">
                    <img src={illustration} alt="" className="size-full object-contain" aria-hidden />
                  </div>
                  <div className="p-4 pe-14">
                    <p className="text-h3">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{body}</p>
                    <AhButton className="mt-3" size="sm" onClick={() => setSharedGameMode(gameId)}>
                      {lang === "ar" ? "العب محليًا" : "Play locally"}
                    </AhButton>
                  </div>
                  <GameHelpHoldIcon gameId={gameId} lang={lang} compact className="absolute end-3 top-3 border-white/25 bg-black/35 text-white backdrop-blur" />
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
