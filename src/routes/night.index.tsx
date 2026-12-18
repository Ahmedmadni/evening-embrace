import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Screen,
  SectionTitle,
} from "@/components/afterhours/base";
import {
  GameProgress,
  ScoreDisplay,
  WalletBar,
} from "@/components/afterhours/game";
import { WinnerRewardPicker } from "@/components/afterhours/winnerRewardPicker";
import { BottomNavigation, GameHeader } from "@/components/afterhours/nav";
import type { LocalSharedGameId } from "@/lib/game/localSharedGames";
import { useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import { managedImageForGame } from "@/lib/admin/managedContentRuntime";

export const Route = createFileRoute("/night/")({
  head: () => ({
    meta: [
      { title: "ليلتنا — AFTER HOURS" },
      {
        name: "description",
        content: "اختاروا لعبة أو سيبوا ليلتنا ترتب الجولات تلقائيًا.",
      },
      { property: "og:title", content: "ليلتنا — AFTER HOURS" },
      {
        property: "og:description",
        content: "ليلة لعب خاصة ليكم انتوا الاتنين.",
      },
    ],
  }),
  component: NightHub,
});

type CoreRoute =
  "/night/board" | "/night/know-me" | "/night/dare" | "/night/lucky";

const LocalSharedGameNight = lazy(() =>
  import("@/components/afterhours/localSharedGameNight").then((module) => ({
    default: module.LocalSharedGameNight,
  })),
);

function openGame(navigate: ReturnType<typeof useNavigate>, route: CoreRoute) {
  switch (route) {
    case "/night/board":
      navigate({
        to: route,
        search: { source: "standalone", returnTo: "/night" },
      });
      break;
    case "/night/know-me":
      navigate({
        to: route,
        search: { source: "standalone", returnTo: "/night", player: null },
      });
      break;
    case "/night/dare":
    case "/night/lucky":
      navigate({
        to: route,
        search: { source: "standalone", returnTo: "/night", player: null },
      });
      break;
  }
}

function NightHub() {
  const {
    state,
    hydrated,
    pauseSession,
    activateSession,
    completeSession,
    setWinner,
  } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sharedGameMode, setSharedGameMode] =
    useState<LocalSharedGameId | null>(null);
  const { session, players, wallets } = state;
  const winnerSlot = session?.winner_player_id
    ? session.winner_player_id === players?.player1.id ||
      session.winner_player_id === "player1"
      ? "player1"
      : session.winner_player_id === players?.player2.id ||
          session.winner_player_id === "player2"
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
              body={
                lang === "ar"
                  ? "ابدأوا ليلة جديدة واختاروا مزاجكم الأول."
                  : t("no_session_sub")
              }
              action={
                <AhButton
                  className="mt-2"
                  onClick={() =>
                    navigate({ to: players ? "/night/setup" : "/setup" })
                  }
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
          <Suspense
            fallback={
              <Panel className="text-center">
                {lang === "ar" ? "بنجهّز اللعبة…" : "Loading game…"}
              </Panel>
            }
          >
            <LocalSharedGameNight
              gameId={sharedGameMode}
              appState={state}
              lang={lang}
              onWinner={setWinner}
              onExit={() => setSharedGameMode(null)}
            />
          </Suspense>
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  const coreGames: {
    route: CoreRoute;
    title: string;
    body: string;
    illustration: string;
  }[] = [
    {
      route: "/night/lucky",
      title: lang === "ar" ? "لفة وحكم" : "Spin & Dare",
      body:
        lang === "ar"
          ? "6 لفات جريئة، زر إيقاف حقيقي، والفائز يختار 3 كروت وضعيات."
          : "Six bold spins, a real stop button, and three position cards for the winner.",
      illustration: "/assets/illustrations/lucky-wheel.webp",
    },
    {
      route: "/night/board",
      title: lang === "ar" ? "لودو الحب" : "Love Ludo",
      body:
        lang === "ar"
          ? "لودو كلاسيكية بأربع قطع لكل واحد ومفاجآت على الطريق."
          : "Classic four-piece Ludo with surprises along the way.",
      illustration: "/assets/illustrations/ludo-couple.webp",
    },
    {
      route: "/night/know-me",
      title: lang === "ar" ? "تعرفني بجد؟" : "Do You Know Me?",
      body:
        lang === "ar"
          ? "شوفوا مين فعلًا عارف اختيارات الطرف التاني."
          : "Guess your partner’s answer.",
      illustration: "/assets/illustrations/know-me.webp",
    },
    {
      route: "/night/dare",
      title: lang === "ar" ? "ورّيني جرأتك" : "Show Your Nerve",
      body:
        lang === "ar"
          ? "تحديات اختيارية، والرفض دايمًا من غير عقوبة."
          : "Consent-first challenges.",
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
      body:
        lang === "ar"
          ? "كل واحد يبني خطة من 3 مراحل سرًا؛ لا يدخل التسلسل المشترك إلا الاختيار المتطابق."
          : "Build private three-stage plans; only matched votes join the shared sequence.",
      illustration: "/assets/illustrations/secret-games.webp",
    },
    {
      gameId: "midnight_draft",
      title: lang === "ar" ? "اختار وخبّي" : "Pick & Hide",
      body:
        lang === "ar"
          ? "3 جولات: اختار بطاقة في السر ومرّر الباقي لشريكك، والتخطي من غير عقوبة."
          : "Three private-pick rounds; pass the remaining pack with penalty-free skips.",
      illustration: "/assets/illustrations/midnight-draft.webp",
    },
    {
      gameId: "intimacy_sync",
      title: lang === "ar" ? "إحنا شبه بعض؟" : "Are We in Sync?",
      body:
        lang === "ar"
          ? "5 جولات واختياران سريان بمهلة 15 ثانية؛ التطابق يرفع المؤشر فقط."
          : "Five timed private-choice rounds; matches raise the for-fun sync score.",
      illustration: "/assets/illustrations/intimacy-sync.webp",
    },
    {
      gameId: "secret_auction",
      title: lang === "ar" ? "مين هيدفع أكتر؟" : "Who Bids More?",
      body:
        lang === "ar"
          ? "5 جولات و100 رقاقة لكل طرف؛ زايدوا في السر أو اختاروا No Bid."
          : "Five private-bid rounds with 100 chips each and an always-available No Bid.",
      illustration: "/assets/illustrations/secret-auction.webp",
    },
    {
      gameId: "the_deal",
      title: lang === "ar" ? "نتفق ولا نبدّل؟" : "Deal or Swap?",
      body:
        lang === "ar"
          ? "5 بطاقات سرية لكل طرف: اكشفوا القيم فقط وتفاوضوا على التبديل في 5 جولات."
          : "Five private cards each; reveal values only and negotiate swaps across five rounds.",
      illustration: "/assets/illustrations/the-deal.webp",
    },
    {
      gameId: "chain_reaction",
      title: lang === "ar" ? "كمّل ولا أوقف؟" : "Keep Going?",
      body:
        lang === "ar"
          ? "ابنوا سلسلة مشتركة وارفعوا المعامل، ثم اختاروا سرًا Cash Out أو Continue."
          : "Build a shared combo, raise the multiplier, then privately choose Cash Out or Continue.",
      illustration: "/assets/illustrations/chain-reaction.webp",
    },
    {
      gameId: "midnight_memory",
      title: lang === "ar" ? "فاكر ولا لأ؟" : "Do You Remember?",
      body:
        lang === "ar"
          ? "شبكة 4×4: طابقوا البطاقات واجمعوا النقاط والقوى وبطاقات الوضعيات النهائية."
          : "Match a 4×4 grid to collect points, powers, and final Position rewards.",
      illustration: "/assets/illustrations/midnight-memory.webp",
    },
    {
      gameId: "double_or_nothing",
      title: lang === "ar" ? "يا تكسب يا تخسر" : "Win It or Lose It",
      body:
        lang === "ar"
          ? "5 مواجهات بنرد وModifier سري وRisk أو Safe وFire Tokens لإعادة الرمية."
          : "Five dice matches with private modifiers, Risk or Safe, and Fire Token rerolls.",
      illustration: "/assets/illustrations/double-or-nothing.webp",
    },
    {
      gameId: "crossroads",
      title: lang === "ar" ? "هتختار إيه؟" : "Which One?",
      body:
        lang === "ar"
          ? "5 مفترقات باختيارات سرية؛ التطابق يصنع الطريق والاختلاف يعبر جسرًا آمنًا بلا خسارة."
          : "Five private-choice crossroads; matches choose the path and mismatches take a safe bridge.",
      illustration: "/assets/illustrations/crossroads.webp",
    },
    {
      gameId: "the_vault",
      title: lang === "ar" ? "افتح الخزنة" : "Crack the Vault",
      body:
        lang === "ar"
          ? "افتحوا ثلاثة أقفال تعاونية: شفرة مشتركة، نرد، ثم مفتاح سري متطابق."
          : "Open three cooperative locks: a shared code, server dice, then a matching secret key.",
      illustration: "/assets/illustrations/the-vault.webp",
    },
    {
      gameId: "midnight_heist",
      title: lang === "ar" ? "المهمة السرية" : "The Secret Mission",
      body:
        lang === "ar"
          ? "أربع مراحل ألغاز غير متماثلة؛ مرشد يرى الدليل ومنفّذ يتصرف، ثم تتبدل الأدوار."
          : "Four asymmetric puzzle stages where a Guide sees the clue, an Operative acts, and roles alternate.",
      illustration: "/assets/illustrations/midnight-heist.webp",
    },
  ];

  const coreImageKeys: Record<CoreRoute, string> = {
    "/night/lucky": "lucky",
    "/night/board": "couple_board",
    "/night/know-me": "know_me",
    "/night/dare": "dare",
  };

  const allGames = [
    ...coreGames.map((game) => ({
      id: game.route,
      title: game.title,
      illustration: managedImageForGame(coreImageKeys[game.route], game.illustration),
      open: () => openGame(navigate, game.route),
    })),
    {
      id: "positions",
      title: lang === "ar" ? "كروت القرب" : "Close-Up Cards",
      illustration: "/assets/illustrations/card-deck.webp",
      open: () =>
        navigate({ to: "/night/positions", search: { returnTo: "/night" } }),
    },
    {
      id: "quickfire",
      title: lang === "ar" ? "أسئلة سريعة" : "Quickfire Couples",
      illustration: "/assets/illustrations/quickfire.svg",
      open: () => navigate({ to: "/night/quickfire" }),
    },
    {
      id: "closer",
      title: lang === "ar" ? "أقرب" : "Closer",
      illustration: "/assets/illustrations/closer.svg",
      open: () => navigate({ to: "/night/closer" }),
    },
    {
      id: "boundaries",
      title: lang === "ar" ? "حدودنا" : "Our Boundaries",
      illustration: "/assets/illustrations/boundaries.svg",
      open: () => navigate({ to: "/night/boundaries" }),
    },
    {
      id: "deeper",
      title: lang === "ar" ? "أسئلة أعمق" : "Deeper Questions",
      illustration: "/assets/illustrations/deeper.svg",
      open: () => navigate({ to: "/night/deeper" }),
    },
    {
      id: "pile_poils",
      title: lang === "ar" ? "خمس مستويات" : "Pile-Poil",
      illustration: "/assets/illustrations/pile-poil.svg",
      open: () => navigate({ to: "/night/pile-poil" }),
    },
    {
      id: "mechanics",
      title: lang === "ar" ? "طريق القرب وخطة الليلة" : "Closeness Path & Tonight Plan",
      illustration: "/assets/illustrations/mechanics.svg",
      open: () => navigate({ to: "/night/mechanics" }),
    },
    {
      id: "truth_packs",
      title: lang === "ar" ? "حزم الحقيقة والجرأة" : "Truth & Dare Packs",
      illustration: "/assets/illustrations/truth-packs.svg",
      open: () => navigate({ to: "/night/truth-packs" }),
    },
    {
      id: "couple_cards",
      title: lang === "ar" ? "بطاقاتنا" : "Couple Cards",
      illustration: "/assets/illustrations/couple-cards.svg",
      open: () => navigate({ to: "/night/couple-cards" }),
    },
    {
      id: "truth_dare",
      title: lang === "ar" ? "حقيقة ولا جرأة؟" : "Truth or Dare?",
      illustration: "/assets/illustrations/truth-dare.svg",
      open: () => navigate({ to: "/night/truth-dare" }),
    },
    ...sharedGames.map((game) => ({
      id: game.gameId,
      title: game.title,
      illustration: managedImageForGame(game.gameId, game.illustration),
      open: () => setSharedGameMode(game.gameId),
    })),
  ];

  return (
    <>
      <Screen className="max-w-7xl">
        <div className="space-y-6">
          <header className="animate-rise">
            <p className="text-caption">AFTER HOURS</p>
            <h1 className="text-h2 text-foreground">
              {lang === "ar" ? "ليلتنا" : "Our Night"}
            </h1>
          </header>

          <Panel className="animate-rise space-y-4">
            <div className="flex items-center gap-3">
              <ScoreDisplay
                player={players.player1}
                score={session.scores.player1}
              />
              <span className="shrink-0 text-xs font-bold text-muted-foreground">
                {lang === "ar" ? "سوا" : t("vs")}
              </span>
              <ScoreDisplay
                player={players.player2}
                score={session.scores.player2}
                align="end"
              />
            </div>
            <GameProgress
              current={session.current_round}
              total={session.total_rounds}
            />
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

          <div className="relative animate-rise overflow-hidden rounded-3xl border border-border bg-surface shadow-elegant">
            <button
              type="button"
              onClick={() => navigate({ to: "/night/play" })}
              className="press active:press-active grid w-full text-start outline-none focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[minmax(0,1.65fr)_minmax(17rem,.7fr)]"
            >
              <span className="block aspect-[16/8] min-h-48 overflow-hidden md:aspect-auto md:min-h-64">
                <img
                  src="/assets/illustrations/app-hero-responsive.webp"
                  alt=""
                  className="size-full object-cover object-center"
                  aria-hidden
                />
              </span>
              <span className="flex min-w-0 flex-col justify-center bg-primary p-6 text-primary-foreground md:p-8">
                <span className="block text-h2">
                  {lang === "ar"
                    ? "سيبوا ليلتنا تختار"
                    : "Let the night choose"}
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-primary-foreground/80">
                  {lang === "ar"
                    ? "هنبدّل بين الألعاب والجولات تلقائيًا من غير ما تحتاروا."
                    : t("start_game_night_sub")}
                </span>
              </span>
            </button>
          </div>

          <section>
            <SectionTitle>
              {lang === "ar" ? "كل الألعاب" : t("game_modes")}
            </SectionTitle>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {allGames.map((game) => (
                <button
                  key={game.id}
                  type="button"
                  onClick={game.open}
                  className="surface-card press animate-rise group overflow-hidden rounded-3xl p-0 text-start outline-none transition hover:-translate-y-0.5 hover:border-primary/35 focus-visible:ring-2 focus-visible:ring-ring active:press-active"
                  aria-label={game.title}
                >
                  <span className="block aspect-[16/9] overflow-hidden bg-[#111426]">
                    <img
                      src={game.id === "positions" ? managedImageForGame("position_cards", game.illustration) : game.illustration}
                      alt=""
                      className="size-full object-contain transition duration-300 group-hover:scale-[1.025]"
                      loading="lazy"
                      decoding="async"
                      aria-hidden
                    />
                  </span>
                  <span className="block border-t border-border px-4 py-4 text-h3">
                    {game.title}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <SectionTitle>
              {lang === "ar" ? "الرصيد" : t("wallet")}
            </SectionTitle>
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
              <AhButton
                variant="outline"
                size="md"
                block
                onClick={pauseSession}
              >
                {lang === "ar" ? "وقف مؤقت" : t("pause_session")}
              </AhButton>
            ) : (
              <AhButton
                variant="outline"
                size="md"
                block
                onClick={activateSession}
              >
                {lang === "ar" ? "كمّل الليلة" : t("continue_game")}
              </AhButton>
            )}
            <AhButton
              variant="danger"
              size="md"
              block
              onClick={() => setConfirmEnd(true)}
            >
              {lang === "ar" ? "انهوا الليلة" : t("end_session")}
            </AhButton>
          </div>
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmEnd}
        onOpenChange={setConfirmEnd}
        title={
          lang === "ar"
            ? "متأكدين إنكم عايزين تنهوا الليلة؟"
            : t("end_session_confirm")
        }
        body={
          lang === "ar"
            ? "الجلسة الحالية هتتقفل وتقدروا تبدأوا ليلة جديدة بعدين."
            : t("end_session_body")
        }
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
