import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Check,
  Clock3,
  EyeOff,
  Hand,
  ShieldCheck,
  Sparkles,
  Unlink,
} from "lucide-react";
import { AhButton, EmptyState, Panel, Pill, SelectableCard } from "./base";
import { GameHeader } from "./nav";
import { AppIcon } from "./appIcon";
import {
  buildLocalSharedGamePool,
  pickLocalPair,
  shuffleLocalSharedItems,
  type LocalSharedGameId,
  type LocalSharedItem,
  type LocalSharedItemKind,
} from "@/lib/game/localSharedGames";
import { allQuestions } from "@/lib/game/questions";
import type { AppState, PlayerSlot } from "@/lib/game/types";
import { managedImageForGame } from "@/lib/admin/managedContentRuntime";

type Lang = "ar" | "en";
type ConsentOutcome = "accept" | "change" | "soft_pass";
type WinnerReporter = (winner: PlayerSlot) => void;
const LocalGameCompletionContext = createContext<(() => void) | undefined>(
  undefined,
);

const GAME_META: Record<
  LocalSharedGameId,
  { ar: string; en: string; minimum: number; illustration: string }
> = {
  secret_sequence: {
    ar: "خطتنا السرية",
    en: "Our Secret Plan",
    minimum: 3,
    illustration: "/assets/illustrations/secret-games.webp",
  },
  midnight_draft: {
    ar: "اختار وخبّي",
    en: "Pick & Hide",
    minimum: 6,
    illustration: "/assets/illustrations/midnight-draft.webp",
  },
  intimacy_sync: {
    ar: "إحنا شبه بعض؟",
    en: "Are We in Sync?",
    minimum: 2,
    illustration: "/assets/illustrations/intimacy-sync.webp",
  },
  secret_auction: {
    ar: "مين هيدفع أكتر؟",
    en: "Who Bids More?",
    minimum: 1,
    illustration: "/assets/illustrations/secret-auction.webp",
  },
  the_deal: {
    ar: "نتفق ولا نبدّل؟",
    en: "Deal or Swap?",
    minimum: 10,
    illustration: "/assets/illustrations/the-deal.webp",
  },
  chain_reaction: {
    ar: "كمّل ولا أوقف؟",
    en: "Keep Going?",
    minimum: 1,
    illustration: "/assets/illustrations/chain-reaction.webp",
  },
  midnight_memory: {
    ar: "فاكر ولا لأ؟",
    en: "Do You Remember?",
    minimum: 4,
    illustration: "/assets/illustrations/midnight-memory.webp",
  },
  double_or_nothing: {
    ar: "يا تكسب يا تخسر",
    en: "Win It or Lose It",
    minimum: 0,
    illustration: "/assets/illustrations/double-or-nothing.webp",
  },
  crossroads: {
    ar: "هتختار إيه؟",
    en: "Which One?",
    minimum: 0,
    illustration: "/assets/illustrations/crossroads.webp",
  },
  the_vault: {
    ar: "افتح الخزنة",
    en: "Crack the Vault",
    minimum: 0,
    illustration: "/assets/illustrations/the-vault.webp",
  },
  midnight_heist: {
    ar: "المهمة السرية",
    en: "The Secret Mission",
    minimum: 0,
    illustration: "/assets/illustrations/midnight-heist.webp",
  },
};

function itemText(item: LocalSharedItem, lang: Lang) {
  return lang === "ar" ? item.textAr : item.textEn;
}

function playerName(state: AppState, slot: PlayerSlot) {
  return (
    state.players?.[slot].name ?? (slot === "player1" ? "Player 1" : "Player 2")
  );
}

function useWinnerReporter(
  winner: PlayerSlot | null,
  onWinner?: WinnerReporter,
) {
  const reportedWinner = useRef<PlayerSlot | null>(null);

  useEffect(() => {
    if (!winner || reportedWinner.current === winner) return;
    reportedWinner.current = winner;
    onWinner?.(winner);
  }, [onWinner, winner]);
}

function ConsentNotice({ lang }: { lang: Lang }) {
  return (
    <Panel className="border-success/30 bg-success/5 p-4">
      <div className="flex items-start gap-3">
        <ShieldCheck
          className="mt-0.5 size-5 shrink-0 text-success"
          aria-hidden
        />
        <p className="text-sm leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "كل نتيجة هنا اقتراح فقط وليست موافقة على التنفيذ. القبول أو التغيير أو التمرير الهادئ متاح في أي وقت، من غير نقاط مخصومة أو عقوبة."
            : "Every result is only a suggestion, never consent to perform it. Accept, change, or Soft Pass at any time with no penalty."}
        </p>
      </div>
    </Panel>
  );
}

function OutcomeButtons({
  lang,
  onChoose,
}: {
  lang: Lang;
  onChoose: (value: ConsentOutcome) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <AhButton size="sm" onClick={() => onChoose("accept")}>
        {lang === "ar" ? "قبول" : "Accept"}
      </AhButton>
      <AhButton size="sm" variant="outline" onClick={() => onChoose("change")}>
        {lang === "ar" ? "تغيير" : "Change"}
      </AhButton>
      <AhButton size="sm" variant="ghost" onClick={() => onChoose("soft_pass")}>
        {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
      </AhButton>
    </div>
  );
}

function ItemCard({
  item,
  lang,
  selected,
  onClick,
  disabled = false,
}: {
  item: LocalSharedItem;
  lang: Lang;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const content = (
    <>
      {item.imageUrl ? (
        <img
          src={item.imageUrl}
          alt={itemText(item, lang)}
          className="mb-3 aspect-[4/3] w-full rounded-xl object-cover"
        />
      ) : null}
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-relaxed">
          {itemText(item, lang)}
        </p>
        {selected ? (
          <Check className="size-5 shrink-0 text-primary" aria-hidden />
        ) : null}
      </div>
    </>
  );
  if (!onClick) return <Panel className="p-4">{content}</Panel>;
  return (
    <SelectableCard
      className="p-4"
      selected={selected ?? false}
      disabled={disabled}
      onClick={onClick}
    >
      {content}
    </SelectableCard>
  );
}

function Handoff({
  lang,
  name,
  onReady,
}: {
  lang: Lang;
  name: string;
  onReady: () => void;
}) {
  return (
    <Panel className="flex min-h-[22rem] flex-col items-center justify-center gap-5 text-center">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <EyeOff className="size-8" aria-hidden />
      </span>
      <div className="space-y-2">
        <h2 className="text-h2">
          {lang === "ar"
            ? `سلّم الهاتف لـ ${name}`
            : `Pass the phone to ${name}`}
        </h2>
        <p className="text-body text-muted-foreground">
          {lang === "ar"
            ? "اتأكد إن الشاشة بعيدة عن اللاعب الأول. مفيش أي اختيار سري ظاهر هنا."
            : "Keep the screen away from the first player. No private choice is shown here."}
        </p>
      </div>
      <AhButton block onClick={onReady}>
        <Hand className="size-5" />
        {lang === "ar" ? "الهاتف معايا" : "I have the phone"}
      </AhButton>
    </Panel>
  );
}

interface FinalRewardSpec {
  ar: string;
  en: string;
  intensity: 1 | 2 | 3;
}

const FINAL_GAME_REWARDS: Record<LocalSharedGameId, FinalRewardSpec[]> = {
  secret_sequence: [
    {
      ar: "نفّذوا أول بوسة من التسلسل لمدة 15 ثانية.",
      en: "Share the first kiss in your sequence for 15 seconds.",
      intensity: 1,
    },
    {
      ar: "نفّذوا خطوتين مقبولتين من التسلسل الآن.",
      en: "Do two accepted sequence steps now.",
      intensity: 2,
    },
    {
      ar: "نفّذوا التسلسل الخاص كاملًا بالوتيرة التي تختاروها.",
      en: "Complete the accepted private sequence at your chosen pace.",
      intensity: 3,
    },
  ],
  midnight_draft: [
    {
      ar: "كل طرف يختار من كروته بوسة يمنحها للآخر.",
      en: "Each partner chooses one drafted kiss to give.",
      intensity: 1,
    },
    {
      ar: "صاحب أعلى كارت يختار مكافأة قريبة مدتها 30 ثانية.",
      en: "The highest-card holder chooses a 30-second close reward.",
      intensity: 2,
    },
    {
      ar: "اختاروا كارتًا خاصًا واحدًا من المسودة ونفّذوه الآن.",
      en: "Choose one accepted private draft card to perform now.",
      intensity: 3,
    },
  ],
  intimacy_sync: [
    {
      ar: "احتفلوا بأعلى تطابق ببوسة طويلة.",
      en: "Celebrate your best match with a long kiss.",
      intensity: 1,
    },
    {
      ar: "اختاروا أحد اختيارات التطابق كمداعبة 30 ثانية.",
      en: "Turn one match into a 30-second tease.",
      intensity: 2,
    },
    {
      ar: "حوّلوا أكثر تطابق جريء لمداعبة خاصة لمدة دقيقة.",
      en: "Turn the boldest match into one minute of private play.",
      intensity: 3,
    },
  ],
  secret_auction: [
    {
      ar: "صاحب أكبر مزايدة يحصل على بوسة يختار مكانها.",
      en: "The top bidder receives a kiss on a chosen spot.",
      intensity: 1,
    },
    {
      ar: "صاحب أكبر مزايدة يختار تدليكًا قريبًا لمدة 45 ثانية.",
      en: "The top bidder chooses a 45-second close massage.",
      intensity: 2,
    },
    {
      ar: "صاحب أكبر مزايدة يختار مداعبة خاصة لمدة دقيقة.",
      en: "The top bidder chooses one minute of private pleasure.",
      intensity: 3,
    },
  ],
  the_deal: [
    {
      ar: "اختموا الصفقة ببوسة وحضن 20 ثانية.",
      en: "Seal the deal with a kiss and 20-second hug.",
      intensity: 1,
    },
    {
      ar: "الفائز يعرض لمسة جريئة واحدة والطرف الآخر يحدد مكانها.",
      en: "The winner offers one bold touch; the partner chooses where.",
      intensity: 2,
    },
    {
      ar: "الفائز يقترح مداعبة خاصة دقيقة واحدة بشروط واضحة.",
      en: "The winner proposes one minute of private play with clear terms.",
      intensity: 3,
    },
  ],
  chain_reaction: [
    {
      ar: "كل وحدة ناجحة تساوي بوسة قصيرة الآن.",
      en: "Each successful link earns one short kiss now.",
      intensity: 1,
    },
    {
      ar: "حوّلوا أطول سلسلة لقبلات ولمسات لمدة 45 ثانية.",
      en: "Turn the longest chain into 45 seconds of kisses and touch.",
      intensity: 2,
    },
    {
      ar: "نفّذوا سلسلة مداعبة خاصة بعدد الوحدات الناجحة.",
      en: "Perform a private pleasure chain matching the successful links.",
      intensity: 3,
    },
  ],
  midnight_memory: [
    {
      ar: "كل زوج متطابق يساوي بوسة واحدة للفائز.",
      en: "Each matched pair earns the winner one kiss.",
      intensity: 1,
    },
    {
      ar: "الفائز يختار من الأزواج المتطابقة تدليكًا لمدة 45 ثانية.",
      en: "The winner turns one matched pair into a 45-second massage.",
      intensity: 2,
    },
    {
      ar: "الفائز يختار بطاقة خاصة واحدة من مجموعة التطابق.",
      en: "The winner chooses one private card from the matched pool.",
      intensity: 3,
    },
  ],
  double_or_nothing: [
    {
      ar: "ضاعفوا المكافأة إلى بوسة مدتها 30 ثانية.",
      en: "Double the reward into a 30-second kiss.",
      intensity: 1,
    },
    {
      ar: "الفائز يختار قبلة أو تدليكًا قريبًا لمدة دقيقة.",
      en: "The winner chooses a kiss or close massage for one minute.",
      intensity: 2,
    },
    {
      ar: "الفائز يختار مداعفة مكافأة خاصة متفق عليها.",
      en: "The winner doubles one mutually accepted private reward.",
      intensity: 3,
    },
  ],
  crossroads: [
    {
      ar: "نفّذوا الطريق الأكثر تطابقًا كبوسة أو حضن.",
      en: "Turn your most aligned path into a kiss or hug.",
      intensity: 1,
    },
    {
      ar: "اختاروا طريقًا واحدًا: قبلات رقبة أو تدليك فخذين.",
      en: "Choose one path: neck kisses or a thigh massage.",
      intensity: 2,
    },
    {
      ar: "اختاروا معًا طريق مداعبة خاصة لمدة دقيقة.",
      en: "Choose a one-minute private path together.",
      intensity: 3,
    },
  ],
  the_vault: [
    {
      ar: "كل قفل مفتوح يساوي بوسة؛ نفّذوها الآن.",
      en: "Each opened lock earns one kiss; share them now.",
      intensity: 1,
    },
    {
      ar: "لو فتحتم قفلين، اختاروا مداعبة قريبة 45 ثانية.",
      en: "If two locks opened, choose 45 seconds of close play.",
      intensity: 2,
    },
    {
      ar: "فتح الخزنة كاملًا يطلق مكافأة خاصة لمدة دقيقة.",
      en: "Opening the full vault unlocks one minute of private pleasure.",
      intensity: 3,
    },
  ],
  midnight_heist: [
    {
      ar: "كل مرحلة ناجحة تساوي بوسة للفريق.",
      en: "Each solved stage earns the team one kiss.",
      intensity: 1,
    },
    {
      ar: "لو نجحت المهمة، تبادلوا قبلات ولمسات لمدة دقيقة.",
      en: "On mission success, share kisses and touch for one minute.",
      intensity: 2,
    },
    {
      ar: "الجائزة المسروقة: مداعبة خاصة متبادلة لمدة دقيقة.",
      en: "The stolen prize: one minute of mutual private pleasure.",
      intensity: 3,
    },
  ],
};

function FinalGameReward({
  gameId,
  state,
  lang,
}: {
  gameId: LocalSharedGameId;
  state: AppState;
  lang: Lang;
}) {
  const onComplete = useContext(LocalGameCompletionContext);
  const level = state.session?.game_level ?? "romantic";
  const maxIntensity = level === "after_hours" ? 3 : level === "hot" ? 2 : 1;
  const mutual = new Set(state.session?.mutual_preference_ids ?? []);
  const rewards = FINAL_GAME_REWARDS[gameId].filter((reward) => {
    if (reward.intensity > maxIntensity) return false;
    if (reward.intensity === 3)
      return mutual.has("bold_dares") && mutual.has("private_rewards");
    if (reward.intensity === 2) return mutual.has("bold_dares");
    return mutual.has("light_dares") || mutual.has("bold_dares");
  });
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<
    "player1" | "handoff" | "player2" | "accepted" | "passed"
  >("player1");
  const reward = rewards[index % Math.max(1, rewards.length)];
  if (!reward)
    return onComplete ? (
      <AhButton block onClick={onComplete}>
        {lang === "ar" ? "كمّلوا السهرة" : "Continue the night"}
      </AhButton>
    ) : null;
  if (phase === "handoff") {
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("player2")}
      />
    );
  }
  if (phase === "accepted" || phase === "passed") {
    return (
      <Panel className="space-y-3 text-center">
        <Pill tone={phase === "accepted" ? "success" : "muted"}>
          {phase === "accepted"
            ? lang === "ar"
              ? "موافقة مشتركة — نفّذوها الآن"
              : "Mutually accepted — enjoy it now"
            : lang === "ar"
              ? "تمرير هادئ بلا أي عقوبة"
              : "Soft Pass with no penalty"}
        </Pill>
        {onComplete ? (
          <AhButton block onClick={onComplete}>
            {lang === "ar" ? "كمّلوا السهرة" : "Continue the night"}
          </AhButton>
        ) : null}
      </Panel>
    );
  }
  const slot: PlayerSlot = phase;
  const choose = (outcome: ConsentOutcome) => {
    if (outcome === "change") {
      setIndex((value) => (value + 1) % rewards.length);
      setPhase("player1");
    } else if (outcome === "soft_pass") {
      setPhase("passed");
    } else {
      setPhase(slot === "player1" ? "handoff" : "accepted");
    }
  };
  return (
    <Panel className="space-y-3 text-center">
      <Pill tone="gold">{lang === "ar" ? "مكافأة اللعبة" : "Game reward"}</Pill>
      <h3 className="text-h3">{playerName(state, slot)}</h3>
      <p className="text-body font-bold">
        {lang === "ar" ? reward.ar : reward.en}
      </p>
      <p className="text-xs text-muted-foreground">
        {lang === "ar"
          ? "لا تصبح المكافأة قابلة للتنفيذ إلا بعد قبول الطرفين كلٌ على حدة."
          : "The reward is actionable only after each partner accepts separately."}
      </p>
      <OutcomeButtons lang={lang} onChoose={choose} />
    </Panel>
  );
}

export function LocalSharedGameNight({
  gameId,
  appState,
  lang,
  onExit,
  onWinner,
  onComplete,
}: {
  gameId: LocalSharedGameId;
  appState: AppState;
  lang: Lang;
  onExit: () => void;
  onWinner?: WinnerReporter;
  onComplete?: () => void;
}) {
  const pool = useMemo(
    () => buildLocalSharedGamePool(appState, gameId),
    [appState, gameId],
  );
  const meta = GAME_META[gameId];
  const playablePool =
    gameId === "the_deal" ||
    gameId === "chain_reaction" ||
    gameId === "midnight_memory" ||
    gameId === "double_or_nothing"
      ? pool.filter((item) => item.kind !== "private_card")
      : pool;
  const chainHasQuestions =
    appState.session?.mutual_preference_ids.some(
      (id) => id === "guess_partner" || id === "deep_questions",
    ) === true;
  const midnightPositionCount = playablePool.filter(
    (item) => item.kind === "position",
  ).length;
  const insufficientPool =
    gameId === "midnight_memory"
      ? midnightPositionCount < 4
      : gameId === "chain_reaction"
        ? playablePool.length < 1 && !chainHasQuestions
        : playablePool.length < meta.minimum;

  return (
    <LocalGameCompletionContext.Provider value={onComplete}>
      <div className="space-y-4 [&_p.text-xs]:text-sm">
        <GameHeader
          helpGameId={gameId}
          title={lang === "ar" ? meta.ar : meta.en}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={onExit}
        />
        <div className="overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-night-blue/10 via-background to-burgundy/10 shadow-sm">
          <img
            src={managedImageForGame(gameId, meta.illustration)}
            alt={
              lang === "ar" ? `مشهد لعبة ${meta.ar}` : `${meta.en} game scene`
            }
            className="aspect-[16/6] w-full object-contain object-center"
          />
        </div>
        <ConsentNotice lang={lang} />
        {insufficientPool ? (
          <EmptyState
            emoji="🃏"
            title={
              lang === "ar"
                ? "محتاجين اختيارات مشتركة أكتر"
                : "More mutual choices needed"
            }
            body={
              lang === "ar"
                ? "ارجعوا لإعداد الليلة ووافقوا سوا على تحديات أو مكافآت خاصة. لا يتم استخدام أي اختيار فردي هنا."
                : "Return to night setup and mutually enable challenges or private rewards. Individual choices are never used here."
            }
            action={
              <AhButton onClick={onExit}>
                {lang === "ar" ? "رجوع للألعاب" : "Back to games"}
              </AhButton>
            }
          />
        ) : gameId === "secret_sequence" ? (
          <SecretSequence pool={playablePool} state={appState} lang={lang} />
        ) : gameId === "midnight_draft" ? (
          <MidnightDraft pool={playablePool} state={appState} lang={lang} />
        ) : gameId === "intimacy_sync" ? (
          <IntimacySync pool={playablePool} state={appState} lang={lang} />
        ) : gameId === "secret_auction" ? (
          <LocalSecretAuction
            pool={playablePool}
            state={appState}
            lang={lang}
          />
        ) : gameId === "the_deal" ? (
          <LocalTheDeal
            pool={playablePool}
            state={appState}
            lang={lang}
            onWinner={onWinner}
          />
        ) : gameId === "chain_reaction" ? (
          <LocalChainReaction
            pool={playablePool}
            state={appState}
            lang={lang}
          />
        ) : gameId === "midnight_memory" ? (
          <LocalMidnightMemory
            pool={playablePool}
            state={appState}
            lang={lang}
            onWinner={onWinner}
          />
        ) : gameId === "double_or_nothing" ? (
          <LocalDoubleOrNothing
            pool={playablePool}
            state={appState}
            lang={lang}
            onWinner={onWinner}
          />
        ) : gameId === "crossroads" ? (
          <LocalCrossroads pool={playablePool} state={appState} lang={lang} />
        ) : gameId === "the_vault" ? (
          <LocalVault pool={playablePool} state={appState} lang={lang} />
        ) : (
          <LocalMidnightHeist
            pool={playablePool}
            state={appState}
            lang={lang}
          />
        )}
      </div>
    </LocalGameCompletionContext.Provider>
  );
}

type SecretPhase =
  | "p1_plan"
  | "handoff_plan"
  | "p2_plan"
  | "reveal"
  | "p1_vote"
  | "handoff_vote"
  | "p2_vote"
  | "result"
  | "done";
type SecretVote = "plan1" | "plan2" | "soft_pass";

function SecretSequence({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const [offer] = useState(() =>
    shuffleLocalSharedItems(pool).slice(0, Math.min(12, pool.length)),
  );
  const [phase, setPhase] = useState<SecretPhase>("p1_plan");
  const [plan1, setPlan1] = useState<string[]>([]);
  const [plan2, setPlan2] = useState<string[]>([]);
  const [stage, setStage] = useState(0);
  const [vote1, setVote1] = useState<SecretVote | null>(null);
  const [vote2, setVote2] = useState<SecretVote | null>(null);
  const [shared, setShared] = useState<string[]>([]);
  const byKey = new Map(pool.map((item) => [item.key, item]));
  const p1 = playerName(state, "player1");
  const p2 = playerName(state, "player2");

  const togglePlan = (slot: PlayerSlot, key: string) => {
    const current = slot === "player1" ? plan1 : plan2;
    const next = current.includes(key)
      ? current.filter((id) => id !== key)
      : current.length < 3
        ? [...current, key]
        : current;
    if (slot === "player1") setPlan1(next);
    else setPlan2(next);
  };
  const agreement =
    vote1 && vote1 === vote2 && vote1 !== "soft_pass" ? vote1 : null;
  const agreedKey =
    agreement === "plan1"
      ? plan1[stage]
      : agreement === "plan2"
        ? plan2[stage]
        : null;

  if (phase === "handoff_plan")
    return (
      <Handoff lang={lang} name={p2} onReady={() => setPhase("p2_plan")} />
    );
  if (phase === "handoff_vote")
    return (
      <Handoff lang={lang} name={p2} onReady={() => setPhase("p2_vote")} />
    );
  if (phase === "done") {
    return (
      <div className="space-y-4">
        <Panel className="space-y-4 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {lang === "ar"
              ? "تسلسلكم المشترك جاهز"
              : "Your shared sequence is ready"}
          </h2>
          {shared.length ? (
            shared.map((key, index) => {
              const item = byKey.get(key);
              return item ? (
                <div key={`${key}:${index}`}>
                  <Pill tone="gold">{index + 1}</Pill>
                  <p className="mt-1 text-sm">{itemText(item, lang)}</p>
                </div>
              ) : null;
            })
          ) : (
            <p className="text-body text-muted-foreground">
              {lang === "ar"
                ? "مفيش تطابق الليلة — وده تمام تمامًا."
                : "No matches tonight — and that is completely okay."}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "التسلسل اقتراح فقط؛ كل خطوة محتاجة موافقة جديدة وقتها."
              : "The sequence is only a suggestion; every step needs fresh consent."}
          </p>
        </Panel>
        <FinalGameReward gameId="secret_sequence" state={state} lang={lang} />
      </div>
    );
  }
  if (phase === "p1_plan" || phase === "p2_plan") {
    const slot: PlayerSlot = phase === "p1_plan" ? "player1" : "player2";
    const selected = slot === "player1" ? plan1 : plan2;
    return (
      <div className="space-y-4">
        <Panel className="space-y-2">
          <Pill tone="gold">
            {lang === "ar" ? "خطة سرية · 3 مراحل" : "Private plan · 3 stages"}
          </Pill>
          <h2 className="text-h3">{playerName(state, slot)}</h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "اختار 3 بطاقات بالترتيب. ما تورّيش الشاشة لشريكك."
              : "Choose 3 cards in order. Keep the screen private."}
          </p>
        </Panel>
        <div className="grid gap-3">
          {offer.map((item) => (
            <ItemCard
              key={item.key}
              item={item}
              lang={lang}
              selected={selected.includes(item.key)}
              disabled={!selected.includes(item.key) && selected.length >= 3}
              onClick={() => togglePlan(slot, item.key)}
            />
          ))}
        </div>
        <AhButton
          block
          disabled={selected.length !== 3}
          onClick={() =>
            setPhase(slot === "player1" ? "handoff_plan" : "reveal")
          }
        >
          {lang === "ar" ? "اقفل الخطة" : "Lock plan"}
        </AhButton>
      </div>
    );
  }
  if (phase === "reveal") {
    const a = byKey.get(plan1[stage] ?? "");
    const b = byKey.get(plan2[stage] ?? "");
    return (
      <div className="space-y-4">
        <Panel>
          <Pill tone="gold">
            {lang === "ar"
              ? `المرحلة ${stage + 1} من 3`
              : `Stage ${stage + 1} of 3`}
          </Pill>
          <h2 className="mt-2 text-h3">
            {lang === "ar"
              ? "اكشفوا الاقتراحين سوا"
              : "Reveal both suggestions together"}
          </h2>
        </Panel>
        {a ? <ItemCard item={a} lang={lang} /> : null}
        {b ? <ItemCard item={b} lang={lang} /> : null}
        <AhButton block onClick={() => setPhase("p1_vote")}>
          {lang === "ar" ? `اختيار ${p1} السري` : `${p1}'s private vote`}
        </AhButton>
      </div>
    );
  }
  if (phase === "p1_vote" || phase === "p2_vote") {
    const slot: PlayerSlot = phase === "p1_vote" ? "player1" : "player2";
    const choose = (vote: SecretVote) => {
      if (slot === "player1") {
        setVote1(vote);
        setPhase("handoff_vote");
      } else {
        setVote2(vote);
        setPhase("result");
      }
    };
    return (
      <div className="space-y-4">
        <Panel>
          <Pill tone="gold">
            {lang === "ar" ? "تصويت سري" : "Private vote"}
          </Pill>
          <h2 className="mt-2 text-h3">{playerName(state, slot)}</h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "اختار الاقتراح الأول أو الثاني، أو مرّر بهدوء."
              : "Pick the first or second suggestion, or Soft Pass."}
          </p>
        </Panel>
        <AhButton block onClick={() => choose("plan1")}>
          {lang === "ar" ? "الاقتراح الأول" : "First suggestion"}
        </AhButton>
        <AhButton block variant="outline" onClick={() => choose("plan2")}>
          {lang === "ar" ? "الاقتراح الثاني" : "Second suggestion"}
        </AhButton>
        <AhButton block variant="ghost" onClick={() => choose("soft_pass")}>
          {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
        </AhButton>
      </div>
    );
  }

  const resolveOutcome = (outcome: ConsentOutcome) => {
    if (outcome === "change") {
      setVote1(null);
      setVote2(null);
      setPhase("p1_vote");
      return;
    }
    if (outcome === "accept" && agreedKey)
      setShared((current) => [...current, agreedKey]);
    setVote1(null);
    setVote2(null);
    if (stage >= 2) setPhase("done");
    else {
      setStage((value) => value + 1);
      setPhase("reveal");
    }
  };
  return (
    <div className="space-y-4">
      <Panel className="space-y-2 text-center">
        <h2 className="text-h2">
          {agreement
            ? lang === "ar"
              ? "اختيار متطابق"
              : "A match"
            : lang === "ar"
              ? "مفيش تطابق — بدون أي عقوبة"
              : "No match — no penalty"}
        </h2>
        {agreedKey && byKey.get(agreedKey) ? (
          <p className="text-body">
            {itemText(byKey.get(agreedKey) as LocalSharedItem, lang)}
          </p>
        ) : null}
      </Panel>
      <OutcomeButtons lang={lang} onChoose={resolveOutcome} />
    </div>
  );
}

type DraftPhase = "p1" | "handoff" | "p2" | "result" | "done";

function MidnightDraft({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const initial = useMemo(
    () => shuffleLocalSharedItems(pool).slice(0, 6),
    [pool],
  );
  const [pack1, setPack1] = useState(() => initial.slice(0, 3));
  const [pack2, setPack2] = useState(() => initial.slice(3, 6));
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<DraftPhase>("p1");
  const [pick1, setPick1] = useState<LocalSharedItem | null>(null);
  const [pick2, setPick2] = useState<LocalSharedItem | null>(null);
  const [draft1, setDraft1] = useState<LocalSharedItem[]>([]);
  const [draft2, setDraft2] = useState<LocalSharedItem[]>([]);
  const p2 = playerName(state, "player2");

  if (phase === "handoff")
    return <Handoff lang={lang} name={p2} onReady={() => setPhase("p2")} />;
  if (phase === "done")
    return (
      <div className="space-y-4">
        <Panel className="text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="mt-2 text-h2">
            {lang === "ar" ? "اكتملت الاختيارات" : "Draft complete"}
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            {lang === "ar"
              ? "كل البطاقات اقتراحات فقط، والتمرير كان من غير عقوبة."
              : "Every card is only a suggestion, and every pass was penalty-free."}
          </p>
        </Panel>
        {draft1.map((item) => (
          <ItemCard key={`a:${item.key}`} item={item} lang={lang} />
        ))}
        {draft2.map((item) => (
          <ItemCard key={`b:${item.key}`} item={item} lang={lang} />
        ))}
        <FinalGameReward gameId="midnight_draft" state={state} lang={lang} />
      </div>
    );
  if (phase === "p1" || phase === "p2") {
    const slot: PlayerSlot = phase === "p1" ? "player1" : "player2";
    const pack = slot === "player1" ? pack1 : pack2;
    const choose = (item: LocalSharedItem | null) => {
      if (slot === "player1") {
        setPick1(item);
        if (item) setDraft1((value) => [...value, item]);
        setPhase("handoff");
      } else {
        setPick2(item);
        if (item) setDraft2((value) => [...value, item]);
        setPhase("result");
      }
    };
    return (
      <div className="space-y-4">
        <Panel>
          <Pill tone="gold">
            {lang === "ar" ? `جولة ${round} من 3` : `Round ${round} of 3`}
          </Pill>
          <h2 className="mt-2 text-h3">{playerName(state, slot)}</h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "اختار بطاقة في السر؛ الباقي هيتنقل لشريكك في الجولة الجاية."
              : "Pick one privately; the rest passes to your partner next round."}
          </p>
        </Panel>
        {pack.map((item) => (
          <ItemCard
            key={item.key}
            item={item}
            lang={lang}
            onClick={() => choose(item)}
          />
        ))}
        <AhButton block variant="ghost" onClick={() => choose(null)}>
          {lang === "ar" ? "تخطي من غير عقوبة" : "Skip with no penalty"}
        </AhButton>
      </div>
    );
  }

  const resolveOutcome = (outcome: ConsentOutcome) => {
    if (outcome !== "accept") {
      if (pick1)
        setDraft1((items) =>
          items.filter((_, index) => index !== items.length - 1),
        );
      if (pick2)
        setDraft2((items) =>
          items.filter((_, index) => index !== items.length - 1),
        );
    }
    if (outcome === "change") {
      setPick1(null);
      setPick2(null);
      setPhase("p1");
      return;
    }
    if (round >= 3) {
      setPick1(null);
      setPick2(null);
      setPhase("done");
      return;
    }
    const remaining1 =
      outcome === "accept" && pick1
        ? pack1.filter((item) => item.key !== pick1.key)
        : pack1;
    const remaining2 =
      outcome === "accept" && pick2
        ? pack2.filter((item) => item.key !== pick2.key)
        : pack2;
    setPack1(remaining2);
    setPack2(remaining1);
    setPick1(null);
    setPick2(null);
    setRound((value) => value + 1);
    setPhase("p1");
  };
  return (
    <div className="space-y-4">
      <Panel className="space-y-2 text-center">
        <h2 className="text-h2">
          {lang === "ar" ? "اختيارات الجولة" : "Round picks"}
        </h2>
        <p className="text-sm">
          {pick1
            ? itemText(pick1, lang)
            : lang === "ar"
              ? `${playerName(state, "player1")}: تمرير هادئ`
              : `${playerName(state, "player1")}: Soft Pass`}
        </p>
        <p className="text-sm">
          {pick2
            ? itemText(pick2, lang)
            : lang === "ar"
              ? `${p2}: تمرير هادئ`
              : `${p2}: Soft Pass`}
        </p>
      </Panel>
      <OutcomeButtons lang={lang} onChoose={resolveOutcome} />
    </div>
  );
}

type SyncPhase = "p1" | "handoff" | "p2" | "reveal" | "done";
type SyncChoice = string | "soft_pass";

function IntimacySync({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const [pair, setPair] = useState<[LocalSharedItem, LocalSharedItem] | null>(
    () => pickLocalPair(pool),
  );
  const [phase, setPhase] = useState<SyncPhase>("p1");
  const [round, setRound] = useState(1);
  const [seconds, setSeconds] = useState(15);
  const [choice1, setChoice1] = useState<SyncChoice | null>(null);
  const [choice2, setChoice2] = useState<SyncChoice | null>(null);
  const [score, setScore] = useState(0);
  const [used, setUsed] = useState<string[]>([]);
  const [matches, setMatches] = useState<LocalSharedItem[]>([]);

  useEffect(() => {
    if (phase !== "p1" && phase !== "p2") return;
    setSeconds(15);
    const ticker = window.setInterval(
      () => setSeconds((value) => Math.max(0, value - 1)),
      1000,
    );
    const timeout = window.setTimeout(() => {
      if (phase === "p1") {
        setChoice1("soft_pass");
        setPhase("handoff");
      } else {
        setChoice2("soft_pass");
        setPhase("reveal");
      }
    }, 15000);
    return () => {
      window.clearInterval(ticker);
      window.clearTimeout(timeout);
    };
  }, [phase, round]);

  if (!pair) return null;
  const matched =
    choice1 !== null && choice1 === choice2 && choice1 !== "soft_pass";
  const matchedItem = matched
    ? (pair.find((item) => item.key === choice1) ?? null)
    : null;
  const choose = (slot: PlayerSlot, value: SyncChoice) => {
    if (slot === "player1") {
      setChoice1(value);
      setPhase("handoff");
    } else {
      setChoice2(value);
      setPhase("reveal");
    }
  };
  if (phase === "handoff")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("p2")}
      />
    );
  if (phase === "done")
    return (
      <div className="space-y-4">
        <Panel className="text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <p className="mt-2 text-4xl font-black">{score}/100</p>
          <h2 className="mt-2 text-h2">
            {lang === "ar" ? "مؤشر التناغم" : "Sync score"}
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            {lang === "ar"
              ? "النتيجة للمرح فقط ولا تعني موافقة على أي اقتراح."
              : "The score is for fun and never means consent to a suggestion."}
          </p>
        </Panel>
        {matches.map((item) => (
          <ItemCard key={item.key} item={item} lang={lang} />
        ))}
        <FinalGameReward gameId="intimacy_sync" state={state} lang={lang} />
      </div>
    );
  if (phase === "p1" || phase === "p2") {
    const slot: PlayerSlot = phase === "p1" ? "player1" : "player2";
    return (
      <div className="space-y-4">
        <Panel className="flex items-center justify-between">
          <div>
            <Pill tone="gold">
              {lang === "ar" ? `جولة ${round} من 5` : `Round ${round} of 5`}
            </Pill>
            <h2 className="mt-2 text-h3">{playerName(state, slot)}</h2>
          </div>
          <div className="flex items-center gap-1 text-lg font-black text-primary">
            <Clock3 className="size-5" />
            {seconds}
          </div>
        </Panel>
        <p className="text-center text-xs text-muted-foreground">
          {lang === "ar"
            ? "اختيارك مخفي، وسيظهر الاختياران معًا بعد القفل."
            : "Your choice is hidden; both choices reveal only after lock."}
        </p>
        {pair.map((item) => (
          <ItemCard
            key={item.key}
            item={item}
            lang={lang}
            onClick={() => choose(slot, item.key)}
          />
        ))}
        <AhButton
          block
          variant="ghost"
          onClick={() => choose(slot, "soft_pass")}
        >
          {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
        </AhButton>
      </div>
    );
  }

  const resolveOutcome = (outcome: ConsentOutcome) => {
    if (outcome === "change") {
      setChoice1(null);
      setChoice2(null);
      setPhase("p1");
      return;
    }
    const acceptedMatch = outcome === "accept" && matched;
    const nextScore = score + (acceptedMatch ? 20 : 0);
    if (acceptedMatch && matchedItem)
      setMatches((value) => [...value, matchedItem]);
    setScore(nextScore);
    if (round >= 5) {
      setPhase("done");
      return;
    }
    const nextUsed = [...used, ...pair.map((item) => item.key)];
    setUsed(nextUsed);
    setPair(pickLocalPair(pool, nextUsed));
    setChoice1(null);
    setChoice2(null);
    setRound((value) => value + 1);
    setPhase("p1");
  };
  return (
    <div className="space-y-4">
      <Panel className="space-y-2 text-center">
        <h2 className="text-h2">
          {matched
            ? lang === "ar"
              ? "تناغم! +20 بعد القبول"
              : "In sync! +20 after accepting"
            : lang === "ar"
              ? "مفيش تطابق — بدون عقوبة"
              : "No match — no penalty"}
        </h2>
        <p className="text-sm text-muted-foreground">
          {choice1 === "soft_pass"
            ? lang === "ar"
              ? `${playerName(state, "player1")}: تمرير هادئ`
              : `${playerName(state, "player1")}: Soft Pass`
            : null}
        </p>
        <p className="text-sm text-muted-foreground">
          {choice2 === "soft_pass"
            ? lang === "ar"
              ? `${playerName(state, "player2")}: تمرير هادئ`
              : `${playerName(state, "player2")}: Soft Pass`
            : null}
        </p>
        {matchedItem ? (
          <p className="text-body">{itemText(matchedItem, lang)}</p>
        ) : null}
        <Pill tone="success">{score + (matched ? 20 : 0)}/100</Pill>
      </Panel>
      <OutcomeButtons lang={lang} onChoose={resolveOutcome} />
    </div>
  );
}
type LocalAuctionPhase = "p1" | "handoff_auction" | "p2" | "reveal" | "done";

function LocalSecretAuction({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const [items] = useState(() => shuffleLocalSharedItems(pool).slice(0, 5));
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<LocalAuctionPhase>("p1");
  const [bid1, setBid1] = useState(0);
  const [bid2, setBid2] = useState(0);
  const [chips, setChips] = useState({ player1: 100, player2: 100 });
  const [wins, setWins] = useState<
    Array<{ item: LocalSharedItem; winner: PlayerSlot; bid: number }>
  >([]);
  const item = items[round] ?? pool[round % pool.length];
  const winner: PlayerSlot | null =
    bid1 > bid2 && bid1 > 0
      ? "player1"
      : bid2 > bid1 && bid2 > 0
        ? "player2"
        : null;

  if (!item) return null;
  if (phase === "handoff_auction") {
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("p2")}
      />
    );
  }
  if (phase === "done") {
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {lang === "ar" ? "اكتمل المزاد السري" : "Secret Auction complete"}
          </h2>
          <p className="font-bold text-primary">
            {lang === "ar"
              ? `الرصيد المتبقي: ${chips.player1} / ${chips.player2}`
              : `Remaining chips: ${chips.player1} / ${chips.player2}`}
          </p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "البطاقات الفائزة اقتراحات فقط، وليست موافقة على التنفيذ."
              : "Winning cards are suggestions only, never execution consent."}
          </p>
        </Panel>
        {wins.length ? (
          wins.map((win, index) => (
            <div key={`${win.item.key}:${index}`} className="space-y-2">
              <Pill tone="gold">
                {playerName(state, win.winner)} · {win.bid}
              </Pill>
              <ItemCard item={win.item} lang={lang} />
            </div>
          ))
        ) : (
          <Panel className="text-center text-sm text-muted-foreground">
            {lang === "ar"
              ? "لا توجد بطاقات فائزة — وده تمام تمامًا."
              : "No winning cards — and that is completely okay."}
          </Panel>
        )}
        <FinalGameReward gameId="secret_auction" state={state} lang={lang} />
      </div>
    );
  }
  if (phase === "p1" || phase === "p2") {
    const slot: PlayerSlot = phase === "p1" ? "player1" : "player2";
    const balance = chips[slot];
    return (
      <div className="space-y-4">
        <Panel className="flex items-center justify-between gap-3">
          <div>
            <Pill tone="gold">
              {lang === "ar"
                ? `جولة ${round + 1} من 5`
                : `Round ${round + 1} of 5`}
            </Pill>
            <h2 className="mt-2 text-h3">{playerName(state, slot)}</h2>
          </div>
          <div className="text-center">
            <p className="text-2xl font-black text-primary">{balance}</p>
            <p className="text-[10px] text-muted-foreground">
              {lang === "ar" ? "رقاقة" : "chips"}
            </p>
          </div>
        </Panel>
        <ItemCard item={item} lang={lang} />
        <LocalBidControl
          key={`${round}:${slot}`}
          balance={balance}
          lang={lang}
          onLock={(bid) => {
            if (slot === "player1") {
              setBid1(bid);
              setPhase("handoff_auction");
            } else {
              setBid2(bid);
              setPhase("reveal");
            }
          }}
        />
      </div>
    );
  }

  const resolveOutcome = (outcome: ConsentOutcome) => {
    if (outcome === "change") {
      setBid1(0);
      setBid2(0);
      setPhase("p1");
      return;
    }
    if (outcome === "accept") {
      const winningBid =
        winner === "player1" ? bid1 : winner === "player2" ? bid2 : 0;
      setChips((current) =>
        winner
          ? { ...current, [winner]: current[winner] - winningBid }
          : current,
      );
      if (winner)
        setWins((current) => [...current, { item, winner, bid: winningBid }]);
    }
    setBid1(0);
    setBid2(0);
    if (round >= 4) setPhase("done");
    else {
      setRound((value) => value + 1);
      setPhase("p1");
    }
  };
  return (
    <div className="space-y-4">
      <ItemCard item={item} lang={lang} />
      <Panel className="space-y-3 text-center">
        <h2 className="text-h2">
          {winner
            ? lang === "ar"
              ? `${playerName(state, winner)} فاز بالمزاد`
              : `${playerName(state, winner)} won`
            : bid1 === bid2 && bid1 > 0
              ? lang === "ar"
                ? "تعادل — لا فائز"
                : "Tie — no winner"
              : lang === "ar"
                ? "محدش زايد"
                : "No bid"}
        </h2>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <Pill tone={winner === "player1" ? "success" : "muted"}>
            {playerName(state, "player1")}: {bid1}
          </Pill>
          <Pill tone={winner === "player2" ? "success" : "muted"}>
            {playerName(state, "player2")}: {bid2}
          </Pill>
        </div>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "عند القبول تُخصم المزايدة الفائزة فقط. التغيير يعيد المزاد، والتمرير يلغي الجولة بلا خصم."
            : "Accept spends only the winning bid. Change restarts the auction; Soft Pass cancels the round with no charge."}
        </p>
      </Panel>
      <OutcomeButtons lang={lang} onChoose={resolveOutcome} />
    </div>
  );
}

function LocalBidControl({
  balance,
  lang,
  onLock,
}: {
  balance: number;
  lang: Lang;
  onLock: (bid: number) => void;
}) {
  const [bid, setBid] = useState(0);
  return (
    <Panel className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="font-bold">
          {lang === "ar" ? "مزايدتك السرية" : "Your secret bid"}
        </p>
        <span className="text-2xl font-black text-primary">{bid}</span>
      </div>
      <input
        aria-label={lang === "ar" ? "قيمة المزايدة" : "Bid amount"}
        type="range"
        min={0}
        max={balance}
        step={1}
        value={bid}
        onChange={(event) => setBid(Number(event.target.value))}
        className="w-full accent-primary"
      />
      <AhButton block onClick={() => onLock(bid)}>
        {bid === 0
          ? lang === "ar"
            ? "بلا مزايدة — ثبّت"
            : "Lock No Bid"
          : lang === "ar"
            ? "اقفل المزايدة"
            : "Lock bid"}
      </AhButton>
    </Panel>
  );
}

type LocalDealPhase =
  | "p1_offer"
  | "handoff_offer"
  | "p2_offer"
  | "values"
  | "p1_decision"
  | "handoff_decision"
  | "p2_decision"
  | "result"
  | "done";

function dealScore(hand: LocalSharedItem[]) {
  const base = hand.reduce((sum, item) => sum + item.value, 0);
  const diversityBonus =
    new Set(hand.map((item) => item.kind)).size >= 3 ? 15 : 0;
  return { base, diversityBonus, total: base + diversityBonus };
}

function LocalTheDeal({
  pool,
  state,
  lang,
  onWinner,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
  onWinner: WinnerReporter | undefined;
}) {
  const [dealt] = useState(() =>
    shuffleLocalSharedItems(
      pool.filter((item) => item.kind !== "private_card"),
    ).slice(0, 10),
  );
  const [hand1, setHand1] = useState(() => dealt.slice(0, 5));
  const [hand2, setHand2] = useState(() => dealt.slice(5, 10));
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<LocalDealPhase>("p1_offer");
  const [offer1, setOffer1] = useState<LocalSharedItem | null>(null);
  const [offer2, setOffer2] = useState<LocalSharedItem | null>(null);
  const [decision1, setDecision1] = useState<ConsentOutcome | null>(null);
  const [decision2, setDecision2] = useState<ConsentOutcome | null>(null);
  const [changeUsed, setChangeUsed] = useState(false);
  const p1 = playerName(state, "player1");
  const p2 = playerName(state, "player2");
  const changed =
    !changeUsed && (decision1 === "change" || decision2 === "change");
  const swapped = decision1 === "accept" && decision2 === "accept";
  const score1 = dealScore(hand1);
  const score2 = dealScore(hand2);
  const finalWinner: PlayerSlot | null =
    phase !== "done" || score1.total === score2.total
      ? null
      : score1.total > score2.total
        ? "player1"
        : "player2";
  useWinnerReporter(finalWinner, onWinner);

  if (phase === "handoff_offer")
    return (
      <Handoff lang={lang} name={p2} onReady={() => setPhase("p2_offer")} />
    );
  if (phase === "handoff_decision")
    return (
      <Handoff lang={lang} name={p2} onReady={() => setPhase("p2_decision")} />
    );
  if (phase === "done") {
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {lang === "ar"
              ? "الكشف المتزامن للمجموعتين"
              : "Both collections revealed together"}
          </h2>
          <p className="font-bold text-primary">
            {score1.total === score2.total
              ? lang === "ar"
                ? "تعادل"
                : "Tie"
              : score1.total > score2.total
                ? `${p1} ${lang === "ar" ? "كسب" : "wins"}`
                : `${p2} ${lang === "ar" ? "كسب" : "wins"}`}
          </p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "مكافأة تنوع 15 نقطة عند جمع 3 أنواع أو أكثر."
              : "A collection with three or more types earns a 15-point diversity bonus."}
          </p>
        </Panel>
        <DealCollection
          title={p1}
          hand={hand1}
          total={score1.total}
          bonus={score1.diversityBonus}
          lang={lang}
        />
        <DealCollection
          title={p2}
          hand={hand2}
          total={score2.total}
          bonus={score2.diversityBonus}
          lang={lang}
        />
        <FinalGameReward gameId="the_deal" state={state} lang={lang} />
      </div>
    );
  }
  if (phase === "p1_offer" || phase === "p2_offer") {
    const slot: PlayerSlot = phase === "p1_offer" ? "player1" : "player2";
    const hand = slot === "player1" ? hand1 : hand2;
    const choose = (item: LocalSharedItem) => {
      if (slot === "player1") {
        setOffer1(item);
        setPhase("handoff_offer");
      } else {
        setOffer2(item);
        setPhase("values");
      }
    };
    return (
      <div className="space-y-4">
        <Panel>
          <Pill tone="gold">
            {lang === "ar" ? `جولة ${round} من 5` : `Round ${round} of 5`}
          </Pill>
          <h2 className="mt-2 text-h3">{playerName(state, slot)}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {lang === "ar"
              ? "اختار بطاقة من مجموعتك سرًا. شريكك سيشوف قيمتها فقط."
              : "Privately offer one card. Your partner will see its value only."}
          </p>
        </Panel>
        {hand.map((item) => (
          <div key={item.key} className="relative">
            <ItemCard item={item} lang={lang} onClick={() => choose(item)} />
            <span className="absolute end-3 top-3 rounded-full bg-primary px-2 py-1 text-xs font-black text-primary-foreground">
              {item.value}
            </span>
          </div>
        ))}
      </div>
    );
  }
  if (phase === "values") {
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <h2 className="text-h2">
            {lang === "ar"
              ? "القيم فقط — النوع والمحتوى مخفيان"
              : "Values only — type and content stay hidden"}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <Pill tone="gold">
              {p1}: {offer1?.value ?? 0}
            </Pill>
            <Pill tone="gold">
              {p2}: {offer2?.value ?? 0}
            </Pill>
          </div>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "التبديل يحتاج قبول الطرفين. التغيير مرة واحدة في الجولة، والتمرير بلا عقوبة."
              : "A swap needs two Accepts. Change is once per round, and Soft Pass has no penalty."}
          </p>
        </Panel>
        <AhButton block onClick={() => setPhase("p1_decision")}>
          {lang === "ar" ? `قرار ${p1} السري` : `${p1}'s private decision`}
        </AhButton>
      </div>
    );
  }
  if (phase === "p1_decision" || phase === "p2_decision") {
    const slot: PlayerSlot = phase === "p1_decision" ? "player1" : "player2";
    const choose = (decision: ConsentOutcome) => {
      if (slot === "player1") {
        setDecision1(decision);
        setPhase("handoff_decision");
      } else {
        setDecision2(decision);
        setPhase("result");
      }
    };
    return (
      <div className="space-y-4">
        <Panel className="space-y-2 text-center">
          <EyeOff className="mx-auto size-8 text-primary" />
          <h2 className="text-h3">{playerName(state, slot)}</h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "قرارك سري ولا يظهر إلا كحصيلة مشتركة بعد قرار الطرفين."
              : "Your decision stays private and only the joint result appears after both decide."}
          </p>
        </Panel>
        <div className="grid grid-cols-3 gap-2">
          <AhButton size="sm" onClick={() => choose("accept")}>
            {lang === "ar" ? "قبول" : "Accept"}
          </AhButton>
          <AhButton
            size="sm"
            variant="outline"
            disabled={changeUsed}
            onClick={() => choose("change")}
          >
            {lang === "ar" ? "تغيير" : "Change"}
          </AhButton>
          <AhButton
            size="sm"
            variant="ghost"
            onClick={() => choose("soft_pass")}
          >
            {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
          </AhButton>
        </div>
      </div>
    );
  }

  const advance = () => {
    if (changed) {
      setChangeUsed(true);
      setOffer1(null);
      setOffer2(null);
      setDecision1(null);
      setDecision2(null);
      setPhase("p1_offer");
      return;
    }
    let next1 = hand1;
    let next2 = hand2;
    if (swapped && offer1 && offer2) {
      next1 = hand1.map((item) => (item.key === offer1.key ? offer2 : item));
      next2 = hand2.map((item) => (item.key === offer2.key ? offer1 : item));
      setHand1(next1);
      setHand2(next2);
    }
    if (round >= 5) {
      setPhase("done");
      return;
    }
    setRound((value) => value + 1);
    setOffer1(null);
    setOffer2(null);
    setDecision1(null);
    setDecision2(null);
    setChangeUsed(false);
    setPhase("p1_offer");
  };
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 text-center">
        <h2 className="text-h2">
          {changed
            ? lang === "ar"
              ? "إعادة العرض — بلا كشف أو عقوبة"
              : "New offers — no reveal or penalty"
            : swapped
              ? lang === "ar"
                ? "تمت الصفقة"
                : "Deal accepted"
              : lang === "ar"
                ? "لا تبديل — بدون عقوبة"
                : "No swap — no penalty"}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <Pill tone="gold">
            {p1}: {offer1?.value ?? 0}
          </Pill>
          <Pill tone="gold">
            {p2}: {offer2?.value ?? 0}
          </Pill>
        </div>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "هويات البطاقات تظل سرية حتى نهاية الجولة الخامسة، ولا يتم استنتاج سبب الرفض أو التغيير."
            : "Card identities stay secret until round five ends; no rejection or change reason is inferred."}
        </p>
      </Panel>
      <AhButton block onClick={advance}>
        {changed
          ? lang === "ar"
            ? "اختاروا عرضين جديدين"
            : "Choose new offers"
          : round >= 5
            ? lang === "ar"
              ? "اكشفوا المجموعتين"
              : "Reveal both collections"
            : lang === "ar"
              ? "الجولة التالية"
              : "Next round"}
      </AhButton>
    </div>
  );
}

function DealCollection({
  title,
  hand,
  total,
  bonus,
  lang,
}: {
  title: string;
  hand: LocalSharedItem[];
  total: number;
  bonus: number;
  lang: Lang;
}) {
  return (
    <div className="space-y-3">
      <Panel className="flex items-center justify-between">
        <h3 className="font-bold">{title}</h3>
        <p className="text-xl font-black text-primary">{total}</p>
      </Panel>
      {hand.map((item, index) => (
        <div key={`${item.key}:${index}`} className="relative">
          <ItemCard item={item} lang={lang} />
          <span className="absolute end-3 top-3 rounded-full bg-primary px-2 py-1 text-xs font-black text-primary-foreground">
            {item.value}
          </span>
        </div>
      ))}
      {bonus ? (
        <p className="text-center text-xs font-semibold text-success">
          +15 {lang === "ar" ? "تنوع" : "diversity"}
        </p>
      ) : null}
    </div>
  );
}

type LocalChainPhase =
  | "p1_module"
  | "handoff_module"
  | "p2_module"
  | "module_result"
  | "p1_cashout"
  | "handoff_cashout"
  | "p2_cashout"
  | "cashout_result"
  | "done";
type LocalCashout = {
  choice: "continue" | "cash_out" | "break_chain";
  nextKind?: LocalSharedItemKind;
};
type LocalChainModuleChoice = ConsentOutcome | `position:${string}`;

function LocalChainReaction({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const modules = useMemo(() => {
    const max =
      state.session?.game_level === "after_hours"
        ? 3
        : state.session?.game_level === "hot"
          ? 2
          : 1;
    const allowQuestions =
      state.session?.mutual_preference_ids.some(
        (id) => id === "guess_partner" || id === "deep_questions",
      ) === true;
    const questions: LocalSharedItem[] = allQuestions().filter(
      (q) => allowQuestions && q.enabled && q.intensity <= max,
    ).map((q) => ({
      key: `know_me:${q.id}`,
      id: q.id,
      kind: "know_me",
      textAr: q.promptAr,
      textEn: q.promptEn,
      value: 20,
    }));
    const dice: LocalSharedItem = {
      key: "dice:shared",
      id: "shared",
      kind: "dice",
      textAr: "ارموا النرد: النجاح من 3 فأعلى",
      textEn: "Roll the die: 3 or higher succeeds",
      value: 20,
    };
    const eligible = pool.filter((item) => item.kind !== "private_card");
    const positions = shuffleLocalSharedItems(
      eligible.filter((item) => item.kind === "position"),
    );
    const positionSets: LocalSharedItem[] = [];
    for (let index = 0; index + 2 < positions.length; index += 3) {
      const options = positions.slice(index, index + 3);
      positionSets.push({
        key: `position_set:${index / 3}`,
        id: `set_${index / 3}`,
        kind: "position",
        textAr: "اختار بطاقة وضعية في السر",
        textEn: "Privately choose a position card",
        value: 20,
        options: options.map((item) => item.key),
      });
    }
    return shuffleLocalSharedItems([
      ...eligible.filter((item) => item.kind !== "position"),
      ...positionSets,
      ...questions,
      dice,
    ]);
  }, [pool, state.session?.game_level, state.session?.mutual_preference_ids]);
  const [phase, setPhase] = useState<LocalChainPhase>("p1_module");
  const [current, setCurrent] = useState<LocalSharedItem>(
    () =>
      modules.find((item) => item.kind === "know_me") ??
      (modules[0] as LocalSharedItem),
  );
  const [module1, setModule1] = useState<LocalChainModuleChoice | null>(null);
  const [module2, setModule2] = useState<LocalChainModuleChoice | null>(null);
  const [cash1, setCash1] = useState<LocalCashout | null>(null);
  const [cash2, setCash2] = useState<LocalCashout | null>(null);
  const [chainLength, setChainLength] = useState(0);
  const [reward, setReward] = useState(0);
  const [completed, setCompleted] = useState<LocalSharedItem[]>([]);
  const [diceRoll, setDiceRoll] = useState<number | null>(null);
  const [broken, setBroken] = useState(false);
  const p1 = playerName(state, "player1");
  const p2 = playerName(state, "player2");
  const multiplier = 1 + chainLength * 0.25;

  if (phase === "handoff_module")
    return (
      <Handoff lang={lang} name={p2} onReady={() => setPhase("p2_module")} />
    );
  if (phase === "handoff_cashout")
    return (
      <Handoff lang={lang} name={p2} onReady={() => setPhase("p2_cashout")} />
    );
  if (phase === "done")
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          {broken ? (
            <Unlink className="mx-auto size-10 text-muted-foreground" />
          ) : (
            <Sparkles className="mx-auto size-10 text-primary" />
          )}
          <h2 className="text-h2">
            {broken
              ? lang === "ar"
                ? "تم كسر السلسلة بقرار مشترك"
                : "Chain jointly broken"
              : lang === "ar"
                ? "تم تحصيل السلسلة"
                : "Chain cashed out"}
          </h2>
          <p className="text-4xl font-black text-primary">
            {broken ? 0 : reward}
          </p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? `طول السلسلة ${chainLength} — لا يوجد فائز فردي.`
              : `Chain length ${chainLength} — there is no individual winner.`}
          </p>
        </Panel>
        {completed.map((item, index) => (
          <ItemCard key={`${item.key}:${index}`} item={item} lang={lang} />
        ))}
        <FinalGameReward gameId="chain_reaction" state={state} lang={lang} />
      </div>
    );
  if (phase === "p1_module" || phase === "p2_module") {
    const slot: PlayerSlot = phase === "p1_module" ? "player1" : "player2";
    const choose = (value: LocalChainModuleChoice) => {
      if (slot === "player1") {
        setModule1(value);
        setPhase("handoff_module");
      } else {
        setModule2(value);
        if (
          module1 === "accept" &&
          value === "accept" &&
          current.kind === "dice"
        )
          setDiceRoll(1 + Math.floor(Math.random() * 6));
        setPhase("module_result");
      }
    };
    const positionOptions = (current.options ?? [])
      .map((key) => pool.find((item) => item.key === key))
      .filter((item): item is LocalSharedItem => !!item);
    return (
      <div className="space-y-4">
        <LocalChainStats
          length={chainLength}
          multiplier={multiplier}
          reward={reward}
          lang={lang}
        />
        {current.kind === "position" ? (
          <Panel className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {lang === "ar"
                ? "اختار من 3 بطاقات في السر؛ لا تدخل السلسلة إلا البطاقة المتطابقة."
                : "Privately choose from three cards; only a matching card enters the chain."}
            </p>
            {positionOptions.map((item) => (
              <ItemCard
                key={item.key}
                item={item}
                lang={lang}
                onClick={() => choose(`position:${item.key}`)}
              />
            ))}
          </Panel>
        ) : (
          <ItemCard item={current} lang={lang} />
        )}
        <Panel className="space-y-3 text-center">
          <EyeOff className="mx-auto size-8 text-primary" />
          <h2 className="text-h3">{playerName(state, slot)}</h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "قرارك سري. الوحدة تنجح فقط بقبول الطرفين، والتخطي يستبدلها بلا عقوبة."
              : "Your decision is private. The module succeeds only with two Accepts; passing replaces it without penalty."}
          </p>
          {current.kind === "position" ? (
            <div className="grid grid-cols-2 gap-2">
              <AhButton variant="outline" onClick={() => choose("change")}>
                {lang === "ar" ? "تغيير" : "Change"}
              </AhButton>
              <AhButton variant="ghost" onClick={() => choose("soft_pass")}>
                {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
              </AhButton>
            </div>
          ) : (
            <OutcomeButtons lang={lang} onChoose={choose} />
          )}
        </Panel>
      </div>
    );
  }
  if (phase === "module_result") {
    const matchedPosition =
      current.kind === "position" &&
      module1 === module2 &&
      module1?.startsWith("position:");
    const succeeded =
      matchedPosition ||
      (module1 === "accept" &&
        module2 === "accept" &&
        (current.kind !== "dice" || (diceRoll ?? 0) >= 3));
    const next = () => {
      if (succeeded) {
        const selected = matchedPosition
          ? (pool.find((item) => `position:${item.key}` === module1) ?? current)
          : current;
        const nextLength = chainLength + 1;
        setChainLength(nextLength);
        setReward((value) => value + Math.floor(20 * (1 + nextLength * 0.25)));
        setCompleted((value) => [...value, selected]);
        setPhase("p1_cashout");
      } else {
        const available = modules.filter(
          (item) =>
            item.key !== current.key &&
            !completed.some((done) => done.key === item.key),
        );
        setCurrent(
          shuffleLocalSharedItems(
            available.length ? available : modules,
          )[0] as LocalSharedItem,
        );
        setModule1(null);
        setModule2(null);
        setDiceRoll(null);
        setPhase("p1_module");
      }
    };
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <h2 className="text-h2">
            {succeeded
              ? lang === "ar"
                ? "الوحدة نجحت"
                : "Module completed"
              : lang === "ar"
                ? "استبدال بلا خسارة"
                : "Replaced with no loss"}
          </h2>
          {diceRoll !== null ? (
            <p className="flex items-center justify-center gap-2 text-4xl font-black text-primary">
              <AppIcon name="Dices" className="size-8" /> {diceRoll}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "لا يتم عرض أو استنتاج سبب أي تغيير أو تمرير."
              : "No reason for a Change or Soft Pass is shown or inferred."}
          </p>
        </Panel>
        <AhButton block onClick={next}>
          {succeeded
            ? lang === "ar"
              ? "قرار التحصيل أو الاستمرار"
              : "Cash out or continue"
            : lang === "ar"
              ? "وحدة بديلة"
              : "Replacement module"}
        </AhButton>
      </div>
    );
  }
  if (phase === "p1_cashout" || phase === "p2_cashout") {
    const slot: PlayerSlot = phase === "p1_cashout" ? "player1" : "player2";
    return (
      <LocalCashoutChoice
        key={`${chainLength}:${slot}`}
        slot={slot}
        state={state}
        lang={lang}
        kinds={Array.from(new Set(modules.map((item) => item.kind)))}
        maxReached={chainLength >= 5}
        onChoose={(value) => {
          if (slot === "player1") {
            setCash1(value);
            setPhase("handoff_cashout");
          } else {
            setCash2(value);
            setPhase("cashout_result");
          }
        }}
      />
    );
  }

  const jointBreak =
    cash1?.choice === "break_chain" && cash2?.choice === "break_chain";
  const cashOut =
    chainLength >= 5 ||
    cash1?.choice !== "continue" ||
    cash2?.choice !== "continue";
  const finishCashout = () => {
    if (jointBreak || cashOut) {
      setBroken(jointBreak);
      setPhase("done");
      return;
    }
    const preferred = [cash1?.nextKind, cash2?.nextKind].filter(
      (kind): kind is LocalSharedItemKind => !!kind,
    );
    const available = modules.filter(
      (item) =>
        preferred.includes(item.kind) &&
        !completed.some((done) => done.key === item.key),
    );
    const fallback = modules.filter(
      (item) => !completed.some((done) => done.key === item.key),
    );
    setCurrent(
      shuffleLocalSharedItems(
        available.length ? available : fallback.length ? fallback : modules,
      )[0] as LocalSharedItem,
    );
    setModule1(null);
    setModule2(null);
    setCash1(null);
    setCash2(null);
    setDiceRoll(null);
    setPhase("p1_module");
  };
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 text-center">
        <h2 className="text-h2">
          {jointBreak
            ? lang === "ar"
              ? "قرار مشترك بكسر السلسلة"
              : "Joint chain-break decision"
            : cashOut
              ? lang === "ar"
                ? "تحصيل آمن يحفظ المكافأة"
                : "Safe cash out preserves the reward"
              : lang === "ar"
                ? "Continue — السلسلة مستمرة"
                : "Continue — chain stays alive"}
        </h2>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "لا نعرض قرار كل طرف منفردًا. أي اختلاف يُحل دائمًا بالخيار الأكثر أمانًا."
            : "Individual choices are not shown. Any mismatch resolves to the safer option."}
        </p>
      </Panel>
      <AhButton block onClick={finishCashout}>
        {jointBreak || cashOut
          ? lang === "ar"
            ? "عرض النتيجة"
            : "Show result"
          : lang === "ar"
            ? "الوحدة التالية"
            : "Next module"}
      </AhButton>
    </div>
  );
}

function LocalCashoutChoice({
  slot,
  state,
  lang,
  kinds,
  maxReached,
  onChoose,
}: {
  slot: PlayerSlot;
  state: AppState;
  lang: Lang;
  kinds: LocalSharedItemKind[];
  maxReached: boolean;
  onChoose: (value: LocalCashout) => void;
}) {
  const [nextKind, setNextKind] = useState<LocalSharedItemKind>(
    kinds[0] ?? "dice",
  );
  return (
    <div className="space-y-4">
      <Panel className="space-y-2 text-center">
        <EyeOff className="mx-auto size-8 text-primary" />
        <h2 className="text-h3">{playerName(state, slot)}</h2>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "اختار في السر. قرار الطرفين يظهر كحصيلة مشتركة فقط."
            : "Choose privately. Only the joint result will be shown."}
        </p>
      </Panel>
      {maxReached ? (
        <AhButton block onClick={() => onChoose({ choice: "cash_out" })}>
          {lang === "ar"
            ? "تحصيل السلسلة المكتملة"
            : "Cash out completed chain"}
        </AhButton>
      ) : (
        <>
          <Panel className="space-y-3">
            <p className="text-xs font-bold">
              {lang === "ar"
                ? "نوع الوحدة التالية عند الاستمرار"
                : "Next module type when continuing"}
            </p>
            <div className="flex flex-wrap gap-2">
              {kinds
                .filter((kind) => kind !== "private_card")
                .map((kind) => (
                  <button
                    type="button"
                    key={kind}
                    onClick={() => setNextKind(kind)}
                    className={
                      (nextKind === kind
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-muted text-muted-foreground") +
                      " rounded-full border px-3 py-2 text-xs font-semibold"
                    }
                  >
                    {kind}
                  </button>
                ))}
            </div>
          </Panel>
          <div className="grid grid-cols-2 gap-2">
            <AhButton
              onClick={() => onChoose({ choice: "continue", nextKind })}
            >
              Continue
            </AhButton>
            <AhButton
              variant="outline"
              onClick={() => onChoose({ choice: "cash_out" })}
            >
              Cash Out
            </AhButton>
          </div>
          <AhButton
            block
            variant="ghost"
            onClick={() => onChoose({ choice: "break_chain" })}
          >
            <Unlink className="size-4" />
            {lang === "ar" ? "طلب كسر السلسلة" : "Request chain break"}
          </AhButton>
        </>
      )}
    </div>
  );
}

function LocalChainStats({
  length,
  multiplier,
  reward,
  lang,
}: {
  length: number;
  multiplier: number;
  reward: number;
  lang: Lang;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <Pill tone="gold">
        {lang === "ar" ? "السلسلة" : "Chain"}: {length}/5
      </Pill>
      <Pill tone="success">×{multiplier.toFixed(2)}</Pill>
      <Pill tone="muted">
        {lang === "ar" ? "رصيد" : "Reward"}: {reward}
      </Pill>
    </div>
  );
}
type LocalMemoryKind = "position" | "command" | "fire" | "love" | "swap";
type LocalMemoryCard = {
  slot: number;
  pairKey: string;
  kind: LocalMemoryKind;
  points: number;
  position?: LocalSharedItem;
};
type LocalMemoryResult = {
  matched: boolean;
  kind?: LocalMemoryKind;
  points: number;
  turnKept: boolean;
};

function LocalMidnightMemory({
  pool,
  state,
  lang,
  onWinner,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
  onWinner: WinnerReporter | undefined;
}) {
  const [board] = useState<LocalMemoryCard[]>(() => {
    const positions = shuffleLocalSharedItems(
      pool.filter((item) => item.kind === "position"),
    ).slice(0, 4);
    const pairs: Omit<LocalMemoryCard, "slot">[] = [
      ...positions.map((position) => ({
        pairKey: `position:${position.id}`,
        kind: "position" as const,
        points: 20,
        position,
      })),
      { pairKey: "power:command", kind: "command", points: 15 },
      { pairKey: "power:fire", kind: "fire", points: 25 },
      { pairKey: "power:love", kind: "love", points: 10 },
      { pairKey: "power:swap", kind: "swap", points: 10 },
    ];
    return shuffleLocalSharedItems([...pairs, ...pairs]).map((card, slot) => ({
      ...card,
      slot,
    }));
  });
  const [phase, setPhase] = useState<"play" | "power" | "done">("play");
  const [turn, setTurn] = useState<PlayerSlot>("player1");
  const [revealed, setRevealed] = useState<number[]>([]);
  const [matchedSlots, setMatchedSlots] = useState<number[]>([]);
  const [scores, setScores] = useState<Record<PlayerSlot, number>>({
    player1: 0,
    player2: 0,
  });
  const [finalPool, setFinalPool] = useState<LocalSharedItem[]>([]);
  const [lastResult, setLastResult] = useState<LocalMemoryResult | null>(null);
  const [completeAfterPower, setCompleteAfterPower] = useState(false);
  const [rewardIndex, setRewardIndex] = useState(0);
  const [rewardChoice, setRewardChoice] = useState<
    "suggestion" | "soft_pass" | null
  >(null);
  const other = turn === "player1" ? "player2" : "player1";
  const finalWinner: PlayerSlot | null =
    phase !== "done" || scores.player1 === scores.player2
      ? null
      : scores.player1 > scores.player2
        ? "player1"
        : "player2";
  useWinnerReporter(finalWinner, onWinner);

  const flip = (slot: number) => {
    if (
      phase !== "play" ||
      revealed.length >= 2 ||
      revealed.includes(slot) ||
      matchedSlots.includes(slot)
    )
      return;
    setLastResult(null);
    setRevealed((value) => [...value, slot]);
  };

  const resolve = () => {
    const first = board[revealed[0] ?? -1];
    const second = board[revealed[1] ?? -1];
    if (!first || !second) return;
    const didMatch = first.pairKey === second.pairKey;
    if (!didMatch) {
      setLastResult({ matched: false, points: 0, turnKept: false });
      setRevealed([]);
      setTurn(other);
      return;
    }
    const nextMatched = [...matchedSlots, first.slot, second.slot];
    const sharedBonus = first.kind === "love" ? 5 : 0;
    setScores((value) => ({
      ...value,
      [turn]: value[turn] + first.points,
      [other]: value[other] + sharedBonus,
    }));
    setMatchedSlots(nextMatched);
    setRevealed([]);
    if (first.kind === "position" && first.position)
      setFinalPool((value) => [...value, first.position as LocalSharedItem]);
    setLastResult({
      matched: true,
      kind: first.kind,
      points: first.points,
      turnKept: first.kind === "command",
    });
    const complete = nextMatched.length === 16;
    if (first.kind === "swap") {
      setCompleteAfterPower(complete);
      setPhase("power");
      return;
    }
    if (complete) {
      setPhase("done");
      return;
    }
    if (first.kind !== "command") setTurn(other);
  };

  const chooseSwap = (usePower: boolean) => {
    if (usePower)
      setScores((value) => ({
        player1: value.player2,
        player2: value.player1,
      }));
    if (completeAfterPower) setPhase("done");
    else {
      setTurn(other);
      setPhase("play");
    }
  };

  if (phase === "done") {
    const activeReward = finalPool[rewardIndex];
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {finalWinner
              ? `${playerName(state, finalWinner)} ${lang === "ar" ? "فاز بأعلى نتيجة" : "wins with the highest Score"}`
              : lang === "ar"
                ? "تعادل"
                : "Tie"}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <Pill tone="gold">
              {playerName(state, "player1")}: {scores.player1}
            </Pill>
            <Pill tone="gold">
              {playerName(state, "player2")}: {scores.player2}
            </Pill>
          </div>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "بطاقات الوضعيات المتطابقة انتقلت إلى مجموعة المكافآت النهائية فقط ولم تُنفذ تلقائيًا."
              : "Matched Position cards moved only into the Final Reward Pool and were never auto-executed."}
          </p>
        </Panel>
        {activeReward ? (
          <div className="space-y-3">
            <ItemCard item={activeReward} lang={lang} />
            <p className="text-center text-xs text-muted-foreground">
              {rewardChoice === "soft_pass"
                ? lang === "ar"
                  ? "تمرير هادئ بلا عقوبة."
                  : "Soft Pass with no penalty."
                : rewardChoice === "suggestion"
                  ? lang === "ar"
                    ? "محفوظة كاقتراح؛ التنفيذ يحتاج موافقة جديدة."
                    : "Saved as a suggestion; execution needs fresh consent."
                  : `${rewardIndex + 1}/${finalPool.length}`}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <AhButton size="sm" onClick={() => setRewardChoice("suggestion")}>
                {lang === "ar" ? "قبول كاقتراح" : "Accept suggestion"}
              </AhButton>
              <AhButton
                size="sm"
                variant="outline"
                onClick={() => {
                  setRewardIndex((value) => (value + 1) % finalPool.length);
                  setRewardChoice(null);
                }}
              >
                {lang === "ar" ? "تغيير" : "Change"}
              </AhButton>
              <AhButton
                size="sm"
                variant="ghost"
                onClick={() => setRewardChoice("soft_pass")}
              >
                {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
              </AhButton>
            </div>
          </div>
        ) : null}
        <FinalGameReward gameId="midnight_memory" state={state} lang={lang} />
      </div>
    );
  }

  if (phase === "power")
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <AppIcon name="RefreshCw" className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {lang === "ar" ? "قوة التبديل" : "Swap power"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? `${playerName(state, turn)} يختار: تبديل رصيدَي النقاط أو الاحتفاظ بالنتيجة الحالية.`
              : `${playerName(state, turn)} chooses whether to swap both scores or keep them.`}
          </p>
        </Panel>
        <div className="grid grid-cols-2 gap-2">
          <AhButton onClick={() => chooseSwap(true)}>
            {lang === "ar" ? "استخدم التبديل" : "Use Swap"}
          </AhButton>
          <AhButton variant="outline" onClick={() => chooseSwap(false)}>
            {lang === "ar" ? "احتفظ بالنقاط" : "Keep scores"}
          </AhButton>
        </div>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Pill tone={turn === "player1" ? "gold" : "muted"}>
          {playerName(state, "player1")}: {scores.player1}
        </Pill>
        <Pill tone={turn === "player2" ? "gold" : "muted"}>
          {playerName(state, "player2")}: {scores.player2}
        </Pill>
      </div>
      {lastResult ? (
        <Panel className="text-center">
          <p className="font-bold">
            {lastResult.matched
              ? lang === "ar"
                ? `تطابق! +${lastResult.points} نقطة`
                : `Match! +${lastResult.points} points`
              : lang === "ar"
                ? "لا يوجد تطابق — انتقل الدور"
                : "No match — turn passed"}
          </p>
          {lastResult.turnKept ? (
            <p className="text-xs font-semibold text-success">
              {lang === "ar"
                ? "قوة الأمر أبقت الدور"
                : "Command power kept the turn"}
            </p>
          ) : null}
        </Panel>
      ) : null}
      <Panel className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">{playerName(state, turn)}</h2>
          <p className="text-xs text-muted-foreground">
            {revealed.length === 0
              ? lang === "ar"
                ? "اكشف بطاقة"
                : "Reveal a card"
              : revealed.length === 1
                ? lang === "ar"
                  ? "اكشف بطاقة ثانية"
                  : "Reveal a second card"
                : lang === "ar"
                  ? "البطاقتان مكشوفتان"
                  : "Two cards revealed"}
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {board.map((card) => (
            <LocalMemoryCardFace
              key={card.slot}
              card={card}
              visible={
                revealed.includes(card.slot) || matchedSlots.includes(card.slot)
              }
              matched={matchedSlots.includes(card.slot)}
              lang={lang}
              onFlip={() => flip(card.slot)}
            />
          ))}
        </div>
      </Panel>
      {revealed.length === 2 ? (
        <AhButton block onClick={resolve}>
          {lang === "ar" ? "تحقق من التطابق" : "Resolve pair"}
        </AhButton>
      ) : null}
      <p className="text-center text-xs text-muted-foreground">
        {lang === "ar"
          ? "المحتوى من اختياراتكم المشتركة فقط؛ كل مكافأة اقتراح وليست موافقة على التنفيذ."
          : "Content comes only from mutual choices; every reward is a suggestion, not execution consent."}
      </p>
    </div>
  );
}

function LocalMemoryCardFace({
  card,
  visible,
  matched,
  lang,
  onFlip,
}: {
  card: LocalMemoryCard;
  visible: boolean;
  matched: boolean;
  lang: Lang;
  onFlip: () => void;
}) {
  const icon =
    card.kind === "command"
      ? "ScrollText"
      : card.kind === "fire"
        ? "Flame"
        : card.kind === "love"
          ? "Heart"
          : "RefreshCw";
  const powerLabel =
    card.kind === "command"
      ? lang === "ar"
        ? "ثبّت الدور"
        : "Keep turn"
      : card.kind === "fire"
        ? lang === "ar"
          ? "نار"
          : "Fire"
        : card.kind === "love"
          ? lang === "ar"
            ? "حب"
            : "Love"
          : lang === "ar"
            ? "بدّل"
            : "Swap";
  return (
    <button
      type="button"
      disabled={visible}
      onClick={onFlip}
      className={
        (matched
          ? "border-success/35 bg-success/5 opacity-75"
          : visible
            ? "border-primary bg-primary/5"
            : "border-border bg-card") +
        " flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border p-1"
      }
    >
      {!visible ? (
        <AppIcon name="Moon" className="size-7" />
      ) : card.kind === "position" && card.position?.imageUrl ? (
        <img
          src={card.position.imageUrl}
          alt={itemText(card.position, lang)}
          className="h-full w-full rounded-lg object-contain"
        />
      ) : card.kind === "position" && card.position ? (
        <span className="line-clamp-5 px-1 text-center text-[10px] font-bold leading-relaxed text-primary">
          {itemText(card.position, lang)}
        </span>
      ) : (
        <div className="text-center">
          <AppIcon name={icon} className="mx-auto size-7" />
          <span className="block text-[10px] font-bold">{powerLabel}</span>
        </div>
      )}
    </button>
  );
}
type LocalDoublePhase =
  | "modifier_p1"
  | "handoff_modifier"
  | "modifier_p2"
  | "stance_p1"
  | "handoff_stance"
  | "stance_p2"
  | "reroll_p1"
  | "handoff_reroll"
  | "reroll_p2"
  | "result"
  | "done";
type LocalDoubleModifier = "attack" | "defend";
type LocalDoubleStance = "risk" | "safe";
type LocalDoubleResult = {
  winner: PlayerSlot | null;
  damage: number;
  rolls: Record<PlayerSlot, number>;
  powers: Record<PlayerSlot, number>;
  modifiers: Record<PlayerSlot, LocalDoubleModifier>;
  stances: Record<PlayerSlot, LocalDoubleStance>;
  position: LocalSharedItem | undefined;
};

function LocalDoubleOrNothing({
  pool,
  state,
  lang,
  onWinner,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
  onWinner: WinnerReporter | undefined;
}) {
  const [rewardPositions] = useState(() =>
    shuffleLocalSharedItems(
      pool.filter((item) => item.kind === "position"),
    ).slice(0, 5),
  );
  const [phase, setPhase] = useState<LocalDoublePhase>("modifier_p1");
  const [matchNumber, setMatchNumber] = useState(1);
  const [health, setHealth] = useState<Record<PlayerSlot, number>>({
    player1: 12,
    player2: 12,
  });
  const [tokens, setTokens] = useState<Record<PlayerSlot, number>>({
    player1: 2,
    player2: 2,
  });
  const [points, setPoints] = useState<Record<PlayerSlot, number>>({
    player1: 0,
    player2: 0,
  });
  const [modifiers, setModifiers] = useState<
    Partial<Record<PlayerSlot, LocalDoubleModifier>>
  >({});
  const [stances, setStances] = useState<
    Partial<Record<PlayerSlot, LocalDoubleStance>>
  >({});
  const [rolls, setRolls] = useState<Partial<Record<PlayerSlot, number>>>({});
  const [lastResult, setLastResult] = useState<LocalDoubleResult | null>(null);
  const [finalPool, setFinalPool] = useState<LocalSharedItem[]>([]);
  const [rewardIndex, setRewardIndex] = useState(0);
  const [rewardChoice, setRewardChoice] = useState<
    "suggestion" | "soft_pass" | null
  >(null);
  const finalWinner: PlayerSlot | null =
    phase !== "done"
      ? null
      : health.player1 === health.player2
        ? points.player1 === points.player2
          ? null
          : points.player1 > points.player2
            ? "player1"
            : "player2"
        : health.player1 > health.player2
          ? "player1"
          : "player2";
  useWinnerReporter(finalWinner, onWinner);

  const rollDie = () => shuffleLocalSharedItems([1, 2, 3, 4, 5, 6])[0] ?? 1;
  const chooseModifier = (slot: PlayerSlot, modifier: LocalDoubleModifier) => {
    setModifiers((value) => ({ ...value, [slot]: modifier }));
    setPhase(slot === "player1" ? "handoff_modifier" : "stance_p1");
  };
  const chooseStance = (slot: PlayerSlot, stance: LocalDoubleStance) => {
    setStances((value) => ({ ...value, [slot]: stance }));
    if (slot === "player1") setPhase("handoff_stance");
    else {
      setRolls({ player1: rollDie(), player2: rollDie() });
      setPhase("reroll_p1");
    }
  };
  const powerFor = (
    roll: number,
    stance: LocalDoubleStance,
    mine: LocalDoubleModifier,
    other: LocalDoubleModifier,
  ) => {
    let power =
      stance === "risk" && roll === 1 ? 0 : roll * (stance === "risk" ? 2 : 1);
    if (mine === "attack") power += 2;
    if (other === "defend") power = Math.max(0, power - 2);
    return power;
  };
  const chooseReroll = (slot: PlayerSlot, spend: boolean) => {
    if (spend && tokens[slot] < 1) return;
    const finalRolls = {
      player1: rolls.player1 ?? 1,
      player2: rolls.player2 ?? 1,
      [slot]: spend ? rollDie() : (rolls[slot] ?? 1),
    } as Record<PlayerSlot, number>;
    setRolls(finalRolls);
    if (spend) setTokens((value) => ({ ...value, [slot]: value[slot] - 1 }));
    if (slot === "player1") {
      setPhase("handoff_reroll");
      return;
    }

    const finalModifiers = modifiers as Record<PlayerSlot, LocalDoubleModifier>;
    const finalStances = stances as Record<PlayerSlot, LocalDoubleStance>;
    const powers = {
      player1: powerFor(
        finalRolls.player1,
        finalStances.player1,
        finalModifiers.player1,
        finalModifiers.player2,
      ),
      player2: powerFor(
        finalRolls.player2,
        finalStances.player2,
        finalModifiers.player2,
        finalModifiers.player1,
      ),
    };
    const winner: PlayerSlot | null =
      powers.player1 === powers.player2
        ? null
        : powers.player1 > powers.player2
          ? "player1"
          : "player2";
    const damage = winner
      ? Math.min(6, Math.max(1, Math.abs(powers.player1 - powers.player2)))
      : 0;
    const loser: PlayerSlot | null =
      winner === "player1"
        ? "player2"
        : winner === "player2"
          ? "player1"
          : null;
    const nextHealth = { ...health };
    const nextPoints = { ...points };
    if (winner && loser) {
      nextHealth[loser] = Math.max(0, nextHealth[loser] - damage);
      nextPoints[winner] += damage;
    }
    const position = winner ? rewardPositions[matchNumber - 1] : undefined;
    if (position) setFinalPool((value) => [...value, position]);
    setHealth(nextHealth);
    setPoints(nextPoints);
    setLastResult({
      winner,
      damage,
      rolls: finalRolls,
      powers,
      modifiers: finalModifiers,
      stances: finalStances,
      position,
    });
    setPhase(
      nextHealth.player1 === 0 || nextHealth.player2 === 0 || matchNumber >= 5
        ? "done"
        : "result",
    );
  };
  const nextMatch = () => {
    setMatchNumber((value) => value + 1);
    setModifiers({});
    setStances({});
    setRolls({});
    setLastResult(null);
    setPhase("modifier_p1");
  };

  if (phase === "handoff_modifier")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("modifier_p2")}
      />
    );
  if (phase === "handoff_stance")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("stance_p2")}
      />
    );
  if (phase === "handoff_reroll")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("reroll_p2")}
      />
    );

  if (phase === "done") {
    const activeReward = finalPool[rewardIndex];
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {finalWinner
              ? `${playerName(state, finalWinner)} ${lang === "ar" ? "فاز" : "wins"}`
              : lang === "ar"
                ? "تعادل"
                : "Tie"}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <Pill tone="gold">
              {playerName(state, "player1")}: {health.player1} ·{" "}
              {points.player1} pts
            </Pill>
            <Pill tone="gold">
              {playerName(state, "player2")}: {health.player2} ·{" "}
              {points.player2} pts
            </Pill>
          </div>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "الحسم بالصحة ثم النقاط. مجموعة المكافآت النهائية مجرد اقتراحات."
              : "Health, then points, decides the winner. The Final Reward Pool contains suggestions only."}
          </p>
        </Panel>
        {activeReward ? (
          <div className="space-y-3">
            <ItemCard item={activeReward} lang={lang} />
            <p className="text-center text-xs text-muted-foreground">
              {rewardChoice === "soft_pass"
                ? lang === "ar"
                  ? "التمرير الهادئ بلا عقوبة."
                  : "Soft Pass with no penalty."
                : rewardChoice === "suggestion"
                  ? lang === "ar"
                    ? "مقبولة كاقتراح فقط؛ التنفيذ يحتاج موافقة جديدة."
                    : "Accepted only as a suggestion; execution needs fresh consent."
                  : `${rewardIndex + 1}/${finalPool.length}`}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <AhButton size="sm" onClick={() => setRewardChoice("suggestion")}>
                {lang === "ar" ? "قبول كاقتراح" : "Accept suggestion"}
              </AhButton>
              <AhButton
                size="sm"
                variant="outline"
                onClick={() => {
                  setRewardIndex((value) => (value + 1) % finalPool.length);
                  setRewardChoice(null);
                }}
              >
                {lang === "ar" ? "تغيير" : "Change"}
              </AhButton>
              <AhButton
                size="sm"
                variant="ghost"
                onClick={() => setRewardChoice("soft_pass")}
              >
                {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
              </AhButton>
            </div>
          </div>
        ) : null}
        <FinalGameReward gameId="double_or_nothing" state={state} lang={lang} />
      </div>
    );
  }

  if (phase === "modifier_p1" || phase === "modifier_p2") {
    const slot: PlayerSlot = phase === "modifier_p1" ? "player1" : "player2";
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <AppIcon name="Shield" className="mx-auto size-10 text-primary" />
          <h2 className="text-h3">
            {playerName(state, slot)} ·{" "}
            {lang === "ar" ? "تأثير سري" : "Private modifier"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "اختار هجومًا أو دفاعًا. لن يظهر الاختيار قبل تثبيت الرميات."
              : "Choose Attack or Defend. It stays hidden until both rolls are final."}
          </p>
        </Panel>
        <div className="grid grid-cols-2 gap-2">
          <AhButton onClick={() => chooseModifier(slot, "attack")}>
            {lang === "ar" ? "هجوم" : "Attack"}
          </AhButton>
          <AhButton
            variant="outline"
            onClick={() => chooseModifier(slot, "defend")}
          >
            {lang === "ar" ? "دفاع" : "Defend"}
          </AhButton>
        </div>
      </div>
    );
  }

  if (phase === "stance_p1" || phase === "stance_p2") {
    const slot: PlayerSlot = phase === "stance_p1" ? "player1" : "player2";
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <AppIcon name="Flame" className="mx-auto size-10 text-primary" />
          <h2 className="text-h3">
            {playerName(state, slot)} ·{" "}
            {lang === "ar" ? "مخاطرة أو أمان" : "Risk or Safe"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "المخاطرة تضاعف الرمية، لكن رقم 1 يصبح خسارة بقوة صفر. الأمان يحسب الرقم كما هو."
              : "Risk doubles the roll, but a one busts to zero power. Safe uses the face value."}
          </p>
        </Panel>
        <div className="grid grid-cols-2 gap-2">
          <AhButton onClick={() => chooseStance(slot, "risk")}>
            {lang === "ar" ? "مخاطرة ×2" : "Risk ×2"}
          </AhButton>
          <AhButton
            variant="outline"
            onClick={() => chooseStance(slot, "safe")}
          >
            {lang === "ar" ? "أمان" : "Safe"}
          </AhButton>
        </div>
      </div>
    );
  }

  if (phase === "reroll_p1" || phase === "reroll_p2") {
    const slot: PlayerSlot = phase === "reroll_p1" ? "player1" : "player2";
    return (
      <div className="space-y-4">
        <DoubleLocalStats
          state={state}
          health={health}
          tokens={tokens}
          points={points}
        />
        <Panel className="space-y-3 text-center">
          <h2 className="text-h3">
            {playerName(state, slot)} ·{" "}
            {lang === "ar" ? "احتفظ أم أعد الرمية؟" : "Keep or reroll?"}
          </h2>
          <p className="flex items-center justify-center gap-2 text-5xl font-black text-primary">
            <AppIcon name="Dices" className="size-9" /> {rolls[slot]}
          </p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "التأثير ما زال سريًا. إعادة الرمية تستهلك رمز نار واحد."
              : "The modifier is still private. A reroll spends one Fire Token."}
          </p>
        </Panel>
        <div className="grid grid-cols-2 gap-2">
          <AhButton variant="gold" onClick={() => chooseReroll(slot, false)}>
            {lang === "ar" ? "احتفظ · وفّر الرمز" : "Keep · Save token"}
          </AhButton>
          <AhButton
            disabled={tokens[slot] < 1}
            onClick={() => chooseReroll(slot, true)}
          >
            <AppIcon name="RefreshCw" className="size-4" />{" "}
            {lang === "ar" ? "أعد الرمية · اصرف رمزًا" : "Reroll · Spend token"}
          </AhButton>
        </div>
      </div>
    );
  }

  if (phase === "result" && lastResult)
    return (
      <div className="space-y-4">
        <DoubleLocalStats
          state={state}
          health={health}
          tokens={tokens}
          points={points}
        />
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-8 text-primary" />
          <h2 className="text-h3">
            {lastResult.winner
              ? `${playerName(state, lastResult.winner)} ${lang === "ar" ? "كسب المواجهة" : "won the match"}`
              : lang === "ar"
                ? "تعادل في المواجهة"
                : "Match tied"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {playerName(state, "player1")}: {lang === "ar" ? "رمية" : "roll"}{" "}
            {lastResult.rolls.player1} · {lastResult.modifiers.player1} ·{" "}
            {lastResult.stances.player1} ·{lang === "ar" ? " القوة" : " power"}{" "}
            {lastResult.powers.player1}
            <br />
            {playerName(state, "player2")}: {lang === "ar" ? "رمية" : "roll"}{" "}
            {lastResult.rolls.player2} · {lastResult.modifiers.player2} ·{" "}
            {lastResult.stances.player2} ·{lang === "ar" ? " القوة" : " power"}{" "}
            {lastResult.powers.player2}
          </p>
          <Pill tone="gold">
            {lang === "ar"
              ? `الضرر ${lastResult.damage}`
              : `Damage ${lastResult.damage}`}
          </Pill>
          {lastResult.position ? (
            <div className="space-y-2">
              <ItemCard item={lastResult.position} lang={lang} />
              <p className="text-xs text-muted-foreground">
                {lang === "ar"
                  ? "أضيفت كاقتراح فقط إلى مجموعة المكافآت النهائية."
                  : "Added only as a suggestion to the Final Reward Pool."}
              </p>
            </div>
          ) : null}
          <AhButton block onClick={nextMatch}>
            {lang === "ar"
              ? `ابدأ المواجهة ${matchNumber + 1}`
              : `Start match ${matchNumber + 1}`}
          </AhButton>
        </Panel>
      </div>
    );

  return null;
}

function DoubleLocalStats({
  state,
  health,
  tokens,
  points,
}: {
  state: AppState;
  health: Record<PlayerSlot, number>;
  tokens: Record<PlayerSlot, number>;
  points: Record<PlayerSlot, number>;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Pill tone="gold">
        {playerName(state, "player1")}: {health.player1} · {tokens.player1} ·{" "}
        {points.player1} pts
      </Pill>
      <Pill tone="gold">
        {playerName(state, "player2")}: {health.player2} · {tokens.player2} ·{" "}
        {points.player2} pts
      </Pill>
    </div>
  );
}

type CrossroadsLocalChoice = "path_a" | "path_b" | "soft_pass";
type CrossroadsLocalPhase =
  "choice_p1" | "handoff" | "choice_p2" | "result" | "done";
type CrossroadsLocalResult = {
  result: "aligned" | "bridge" | "soft_pass" | "changed";
  route: "path_a" | "path_b" | "bridge";
};

const CROSSROADS_LOCAL_SCENES = [
  {
    ar: ["طريق هادئ نتكلم فيه", "طريق مرح نضحك فيه"],
    en: ["A calm road to talk", "A playful road to laugh"],
  },
  {
    ar: ["نسترجع ذكرى جميلة", "نتخيل مغامرة جديدة"],
    en: ["Revisit a warm memory", "Imagine a new adventure"],
  },
  {
    ar: ["نختار الراحة والبساطة", "نضيف مفاجأة صغيرة"],
    en: ["Choose comfort and simplicity", "Add a small surprise"],
  },
  {
    ar: ["نشارك امتنانًا", "نشارك أمنية"],
    en: ["Share gratitude", "Share a wish"],
  },
  {
    ar: ["نختم بلحظة هادئة", "نختم بوعد لطيف"],
    en: ["Close with a quiet moment", "Close with a kind promise"],
  },
] as const;

function LocalCrossroads({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const [phase, setPhase] = useState<CrossroadsLocalPhase>("choice_p1");
  const [chapter, setChapter] = useState(1);
  const [choice1, setChoice1] = useState<CrossroadsLocalChoice | null>(null);
  const [choice2, setChoice2] = useState<CrossroadsLocalChoice | null>(null);
  const [harmony, setHarmony] = useState(0);
  const [journey, setJourney] = useState<CrossroadsLocalResult[]>([]);
  const [lastResult, setLastResult] = useState<CrossroadsLocalResult | null>(
    null,
  );
  const [scenes] = useState(() => shuffleLocalSharedItems(pool).slice(0, 10));
  const generatedA = scenes[(chapter - 1) * 2];
  const generatedB = scenes[(chapter - 1) * 2 + 1];
  const fallback =
    CROSSROADS_LOCAL_SCENES[chapter - 1] ?? CROSSROADS_LOCAL_SCENES[0];
  const labels =
    generatedA && generatedB
      ? [itemText(generatedA, lang), itemText(generatedB, lang)]
      : lang === "ar"
        ? fallback.ar
        : fallback.en;

  const choose = (slot: PlayerSlot, value: CrossroadsLocalChoice) => {
    if (slot === "player1") {
      setChoice1(value);
      setPhase("handoff");
      return;
    }
    const first = choice1 ?? "soft_pass";
    const result: CrossroadsLocalResult =
      first === "soft_pass" || value === "soft_pass"
        ? { result: "soft_pass", route: "bridge" }
        : first === value
          ? { result: "aligned", route: value }
          : { result: "bridge", route: "bridge" };
    if (result.result === "aligned") setHarmony((score) => score + 1);
    setChoice1(null);
    setChoice2(null);
    setLastResult(result);
    setJourney((items) => [...items, result]);
    setPhase(chapter >= 5 ? "done" : "result");
  };

  const changeScene = () => {
    const result: CrossroadsLocalResult = {
      result: "changed",
      route: "bridge",
    };
    setChoice1(null);
    setChoice2(null);
    setLastResult(result);
    setJourney((items) => [...items, result]);
    setPhase(chapter >= 5 ? "done" : "result");
  };

  const next = () => {
    setChapter((value) => value + 1);
    setChoice1(null);
    setChoice2(null);
    setLastResult(null);
    setPhase("choice_p1");
  };

  if (phase === "handoff")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("choice_p2")}
      />
    );
  if (phase === "done")
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {lang === "ar" ? "حكايتكم اكتملت" : "Your story is complete"}
          </h2>
          <Pill tone="gold">
            {lang === "ar"
              ? `تناغم ${harmony} من 5`
              : `Harmony ${harmony} of 5`}
          </Pill>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "المؤشر للمرح فقط، وليس تقييمًا للعلاقة. لم يتم حفظ أي اختيار فردي."
              : "The score is only for fun, never a relationship rating. No individual choice was saved."}
          </p>
        </Panel>
        {journey.map((item, index) => (
          <Panel key={index} className="flex items-center justify-between p-3">
            <span className="text-xs font-bold">
              {lang === "ar" ? `الفصل ${index + 1}` : `Chapter ${index + 1}`}
            </span>
            <Pill tone="muted">
              {item.result === "aligned"
                ? lang === "ar"
                  ? "تناغم"
                  : "Aligned"
                : item.result === "bridge"
                  ? lang === "ar"
                    ? "جسر"
                    : "Bridge"
                  : item.result === "changed"
                    ? lang === "ar"
                      ? "تغيير"
                      : "Changed"
                    : "Soft Pass"}
            </Pill>
          </Panel>
        ))}
        <FinalGameReward gameId="crossroads" state={state} lang={lang} />
      </div>
    );
  if (phase === "result" && lastResult) {
    const title =
      lastResult.result === "aligned"
        ? lang === "ar"
          ? "اخترتم نفس الطريق"
          : "You chose the same path"
        : lastResult.result === "bridge"
          ? lang === "ar"
            ? "لقيتم جسرًا مشتركًا"
            : "You found a shared bridge"
          : lastResult.result === "soft_pass"
            ? lang === "ar"
              ? "مررتم المفترق بهدوء"
              : "You softly passed this crossroad"
            : lang === "ar"
              ? "غيّرتم المشهد"
              : "You changed the scene";
    const route =
      lastResult.route === "path_a"
        ? labels[0]
        : lastResult.route === "path_b"
          ? labels[1]
          : lang === "ar"
            ? "جسر محايد يحفظ راحة الطرفين"
            : "A neutral bridge that keeps both partners comfortable";
    return (
      <Panel className="space-y-4 text-center">
        <Sparkles className="mx-auto size-8 text-primary" />
        <h2 className="text-h3">{title}</h2>
        <p className="text-sm text-muted-foreground">{route}</p>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "النتيجة جماعية؛ لم نعرض الاختيارات الفردية أو سبب التغيير."
            : "Only the group result is shown; individual choices and reasons stay hidden."}
        </p>
        <AhButton block onClick={next}>
          {lang === "ar" ? "المفترق التالي" : "Next crossroad"}
        </AhButton>
      </Panel>
    );
  }

  const slot: PlayerSlot = phase === "choice_p1" ? "player1" : "player2";
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 text-center">
        <AppIcon name="Signpost" className="mx-auto size-10 text-primary" />
        <h2 className="text-h3">
          {playerName(state, slot)} ·{" "}
          {lang === "ar" ? `المفترق ${chapter}` : `Crossroad ${chapter}`}
        </h2>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "اختار طريقًا في السر. لا توجد إجابة صحيحة أو خسارة."
            : "Choose a path privately. There is no wrong answer or penalty."}
        </p>
      </Panel>
      <div className="space-y-2">
        <AhButton block onClick={() => choose(slot, "path_a")}>
          {labels[0]}
        </AhButton>
        <AhButton
          block
          variant="outline"
          onClick={() => choose(slot, "path_b")}
        >
          {labels[1]}
        </AhButton>
        <AhButton
          block
          variant="ghost"
          onClick={() => choose(slot, "soft_pass")}
        >
          {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
        </AhButton>
        <AhButton block size="sm" variant="outline" onClick={changeScene}>
          {lang === "ar" ? "تغيير المشهد" : "Change scene"}
        </AhButton>
      </div>
    </div>
  );
}

type LocalVaultPhase =
  | "sequence_p1"
  | "sequence_handoff"
  | "sequence_p2"
  | "dice_p1"
  | "dice_p2"
  | "key_p1"
  | "key_handoff"
  | "key_p2"
  | "done";
type LocalVaultKey = "bronze" | "silver" | "gold";
type LocalVaultJourney = {
  lock: "sequence" | "dice" | "key";
  result: "opened" | "soft_pass";
};

function localVaultCode() {
  return Array.from({ length: 4 }, () =>
    String(shuffleLocalSharedItems([1, 2, 3, 4])[0] ?? 1),
  ).join("");
}

function LocalVault({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const [phase, setPhase] = useState<LocalVaultPhase>("sequence_p1");
  const [code, setCode] = useState(localVaultCode);
  const [input, setInput] = useState("");
  const [dice, setDice] = useState<Partial<Record<PlayerSlot, number>>>({});
  const [keyP1, setKeyP1] = useState<LocalVaultKey | null>(null);
  const [attempt, setAttempt] = useState(1);
  const [opened, setOpened] = useState(0);
  const [journey, setJourney] = useState<LocalVaultJourney[]>([]);
  const [notice, setNotice] = useState<string | null>(() => {
    const opening = shuffleLocalSharedItems(pool)[0];
    return opening ? itemText(opening, lang) : null;
  });
  const currentLock: LocalVaultJourney["lock"] = phase.startsWith("sequence")
    ? "sequence"
    : phase.startsWith("dice")
      ? "dice"
      : "key";

  const submitCode = (slot: PlayerSlot) => {
    if (slot === "player1") {
      setInput("");
      setPhase("sequence_handoff");
      return;
    }
    if (input.length !== 4) return;
    const success = input === code;
    setInput("");
    if (success) {
      setOpened((value) => value + 1);
      setJourney((items) => [...items, { lock: "sequence", result: "opened" }]);
      setAttempt(1);
      setNotice(
        lang === "ar"
          ? "الشفرة صحيحة — القفل الأول اتفتح."
          : "Correct code — lock one opened.",
      );
      setPhase("dice_p1");
    } else {
      setAttempt((value) => value + 1);
      setNotice(
        lang === "ar"
          ? "الشفرة لم تتطابق. محاولة جديدة بلا خصم."
          : "The code did not match. Retry without penalty.",
      );
      setPhase("sequence_p1");
    }
  };

  const rollDie = (slot: PlayerSlot) => {
    const roll = shuffleLocalSharedItems([1, 2, 3, 4, 5, 6])[0] ?? 1;
    if (slot === "player1") {
      setDice({ player1: roll });
      setPhase("dice_p2");
      return;
    }
    const total = (dice.player1 ?? 1) + roll;
    setDice({});
    if (total >= 7) {
      setOpened((value) => value + 1);
      setJourney((items) => [...items, { lock: "dice", result: "opened" }]);
      setAttempt(1);
      setNotice(
        lang === "ar"
          ? `المجموع ${total} — قفل النرد اتفتح.`
          : `Total ${total} — dice lock opened.`,
      );
      setPhase("key_p1");
    } else {
      setAttempt((value) => value + 1);
      setNotice(
        lang === "ar"
          ? `المجموع ${total}. محاولة جديدة بلا خصم.`
          : `Total ${total}. Retry without penalty.`,
      );
      setPhase("dice_p1");
    }
  };

  const chooseKey = (slot: PlayerSlot, value: LocalVaultKey) => {
    if (slot === "player1") {
      setKeyP1(value);
      setPhase("key_handoff");
      return;
    }
    const success = keyP1 === value;
    setKeyP1(null);
    if (success) {
      setOpened((count) => count + 1);
      setJourney((items) => [...items, { lock: "key", result: "opened" }]);
      setNotice(null);
      setPhase("done");
    } else {
      setAttempt((value) => value + 1);
      setNotice(
        lang === "ar"
          ? "المفتاحان مختلفان. محاولة جديدة بلا كشف أو خصم."
          : "The keys differ. Retry without exposure or penalty.",
      );
      setPhase("key_p1");
    }
  };

  const change = () => {
    setKeyP1(null);
    setDice({});
    setInput("");
    setAttempt((value) => value + 1);
    if (currentLock === "sequence") setCode(localVaultCode());
    setNotice(
      lang === "ar"
        ? "تم تغيير المحاولة ومسح أي إجابة معلقة."
        : "The attempt changed and pending answers were cleared.",
    );
    setPhase(
      currentLock === "sequence"
        ? "sequence_p1"
        : currentLock === "dice"
          ? "dice_p1"
          : "key_p1",
    );
  };

  const softPass = () => {
    setKeyP1(null);
    setDice({});
    setInput("");
    setAttempt(1);
    setJourney((items) => [
      ...items,
      { lock: currentLock, result: "soft_pass" },
    ]);
    setNotice(
      lang === "ar" ? "تمرير هادئ بلا عقوبة." : "Soft Pass with no penalty.",
    );
    if (currentLock === "sequence") setPhase("dice_p1");
    else if (currentLock === "dice") setPhase("key_p1");
    else setPhase("done");
  };

  if (phase === "sequence_handoff")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("sequence_p2")}
      />
    );
  if (phase === "key_handoff")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, "player2")}
        onReady={() => setPhase("key_p2")}
      />
    );
  if (phase === "done")
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {opened === 3
              ? lang === "ar"
                ? "الخزنة اتفتحت"
                : "The Vault is open"
              : lang === "ar"
                ? "المحاولة انتهت بهدوء"
                : "The attempt ended safely"}
          </h2>
          <Pill tone="gold">
            {lang === "ar"
              ? `${opened} من 3 أقفال اتفتحت بالتعاون`
              : `${opened} of 3 locks opened together`}
          </Pill>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "لا يوجد فائز فردي، ولم يتم حفظ أي شفرة أو مفتاح أو اعتبار النتيجة موافقة تنفيذ."
              : "There is no individual winner; no code or key was saved, and the result is not execution consent."}
          </p>
        </Panel>
        {journey.map((entry, index) => (
          <Panel key={index} className="flex items-center justify-between p-3">
            <span className="text-xs font-bold">
              {entry.lock === "sequence"
                ? lang === "ar"
                  ? "الشفرة"
                  : "Code"
                : entry.lock === "dice"
                  ? lang === "ar"
                    ? "النرد"
                    : "Dice"
                  : lang === "ar"
                    ? "المفتاح"
                    : "Key"}
            </span>
            <Pill tone="muted">
              {entry.result === "opened"
                ? lang === "ar"
                  ? "مفتوح"
                  : "Opened"
                : lang === "ar"
                  ? "تمرير هادئ"
                  : "Soft Pass"}
            </Pill>
          </Panel>
        ))}
        <FinalGameReward gameId="the_vault" state={state} lang={lang} />
      </div>
    );

  const controls = (
    <div className="grid grid-cols-2 gap-2">
      <AhButton size="sm" variant="outline" onClick={change}>
        {lang === "ar" ? "تغيير" : "Change"}
      </AhButton>
      <AhButton size="sm" variant="ghost" onClick={softPass}>
        {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
      </AhButton>
    </div>
  );
  if (phase === "sequence_p1" || phase === "sequence_p2") {
    const slot: PlayerSlot = phase === "sequence_p1" ? "player1" : "player2";
    const positions = slot === "player1" ? [0, 2] : [1, 3];
    return (
      <div className="space-y-4">
        <VaultLocalStatus
          opened={opened}
          attempt={attempt}
          notice={notice}
          lang={lang}
        />
        <Panel className="space-y-4 text-center">
          <AppIcon
            name="LockKeyhole"
            className="mx-auto size-10 text-primary"
          />
          <h2 className="text-h3">
            {playerName(state, slot)} ·{" "}
            {lang === "ar" ? "الشفرة المشتركة" : "Shared code"}
          </h2>
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="rounded-xl border border-border p-3 text-xl font-black text-primary"
              >
                {positions.includes(index) ? code[index] : "?"}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {slot === "player1"
              ? lang === "ar"
                ? "احفظ الرقمين وقلهم لشريكك بصوتك من غير ما تعرض الشاشة."
                : "Remember your two digits and tell them to your partner without showing the screen."
              : lang === "ar"
                ? "ادمج الرقمين اللي سمعتهم مع الرقمين الظاهرين عندك، واكتب الشفرة كاملة."
                : "Combine the two spoken digits with the two shown here, then enter the complete code."}
          </p>
          {slot === "player2" ? (
            <input
              value={input}
              onChange={(event) =>
                setInput(event.target.value.replace(/[^1-4]/g, "").slice(0, 4))
              }
              inputMode="numeric"
              aria-label={
                lang === "ar" ? "الشفرة الكاملة" : "Complete vault code"
              }
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-xl font-black tracking-[0.5em]"
            />
          ) : null}
          <AhButton
            block
            disabled={slot === "player2" && input.length !== 4}
            onClick={() => submitCode(slot)}
          >
            {slot === "player1"
              ? lang === "ar"
                ? "حفظت الرقمين"
                : "I memorized my digits"
              : lang === "ar"
                ? "افتح القفل"
                : "Open the lock"}
          </AhButton>
        </Panel>
        {controls}
      </div>
    );
  }
  if (phase === "dice_p1" || phase === "dice_p2") {
    const slot: PlayerSlot = phase === "dice_p1" ? "player1" : "player2";
    return (
      <div className="space-y-4">
        <VaultLocalStatus
          opened={opened}
          attempt={attempt}
          notice={notice}
          lang={lang}
        />
        <Panel className="space-y-4 text-center">
          <AppIcon name="Dices" className="mx-auto size-10 text-primary" />
          <h2 className="text-h3">
            {playerName(state, slot)} ·{" "}
            {lang === "ar" ? "قفل النرد" : "Dice lock"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "كل طرف يرمي مرة؛ مجموع 7 أو أكثر يفتح القفل."
              : "Each partner rolls once; a total of seven or more opens the lock."}
          </p>
          {dice.player1 ? (
            <Pill tone="gold">
              {playerName(state, "player1")}: {dice.player1}
            </Pill>
          ) : null}
          <AhButton block onClick={() => rollDie(slot)}>
            {lang === "ar" ? "ارمِ النرد" : "Roll the die"}
          </AhButton>
        </Panel>
        {controls}
      </div>
    );
  }
  const slot: PlayerSlot = phase === "key_p1" ? "player1" : "player2";
  return (
    <div className="space-y-4">
      <VaultLocalStatus
        opened={opened}
        attempt={attempt}
        notice={notice}
        lang={lang}
      />
      <Panel className="space-y-4 text-center">
        <AppIcon name="KeyRound" className="mx-auto size-10 text-primary" />
        <h2 className="text-h3">
          {playerName(state, slot)} ·{" "}
          {lang === "ar" ? "المفتاح السري" : "Secret key"}
        </h2>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "اختاروا نفس المفتاح. لا يظهر اختيار أي طرف، وعدم التطابق يعيد المحاولة بلا خصم."
            : "Choose the same key. Choices stay hidden and a mismatch retries without penalty."}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <AhButton
            size="sm"
            variant="outline"
            onClick={() => chooseKey(slot, "bronze")}
          >
            {lang === "ar" ? "برونزي" : "Bronze"}
          </AhButton>
          <AhButton
            size="sm"
            variant="outline"
            onClick={() => chooseKey(slot, "silver")}
          >
            {lang === "ar" ? "فضي" : "Silver"}
          </AhButton>
          <AhButton
            size="sm"
            variant="gold"
            onClick={() => chooseKey(slot, "gold")}
          >
            {lang === "ar" ? "ذهبي" : "Gold"}
          </AhButton>
        </div>
      </Panel>
      {controls}
    </div>
  );
}

function VaultLocalStatus({
  opened,
  attempt,
  notice,
  lang,
}: {
  opened: number;
  attempt: number;
  notice: string | null;
  lang: Lang;
}) {
  return (
    <Panel className="space-y-2 p-3 text-center">
      <Pill tone="gold">
        {lang === "ar"
          ? `${opened}/3 أقفال · محاولة ${attempt}`
          : `${opened}/3 locks · Attempt ${attempt}`}
      </Pill>
      {notice ? (
        <p className="text-xs text-muted-foreground">{notice}</p>
      ) : null}
    </Panel>
  );
}

type LocalHeistPhase =
  "guide" | "heist_handoff" | "operative" | "result" | "done";
type LocalHeistPuzzle = {
  id: string;
  answer: string;
  clueAr: string;
  clueEn: string;
  options: string[];
  inputKind: "choice" | "code";
};
type LocalHeistJourney = { stage: number; result: "solved" | "soft_pass" };

const LOCAL_HEIST_CHOICES: Record<string, { ar: string; en: string }> = {
  roof: { ar: "السطح", en: "Roof" },
  alley: { ar: "الممر", en: "Alley" },
  tunnel: { ar: "النفق", en: "Tunnel" },
  moon: { ar: "القمر", en: "Moon" },
  ember: { ar: "الجمر", en: "Ember" },
  echo: { ar: "الصدى", en: "Echo" },
  bridge: { ar: "الجسر", en: "Bridge" },
  river: { ar: "النهر", en: "River" },
  market: { ar: "السوق", en: "Market" },
};

function localHeistPuzzle(stage: number): LocalHeistPuzzle {
  const pick = shuffleLocalSharedItems([0, 1, 2])[0] ?? 0;
  if (stage === 1)
    return [
      {
        id: "route_roof",
        answer: "roof",
        clueAr: "الكاميرات الأرضية متقاطعة؛ نقطة العمى الوحيدة فوقكم.",
        clueEn: "Ground cameras overlap; the only blind spot is above you.",
        options: ["roof", "alley", "tunnel"],
        inputKind: "choice" as const,
      },
      {
        id: "route_alley",
        answer: "alley",
        clueAr: "المدخل والسطح تحت المراقبة؛ الممر الضيق خالٍ.",
        clueEn:
          "The entrance and roof are watched; the narrow passage is clear.",
        options: ["roof", "alley", "tunnel"],
        inputKind: "choice" as const,
      },
      {
        id: "route_tunnel",
        answer: "tunnel",
        clueAr: "كل الطرق مكشوفة ما عدا المسار تحت الشارع.",
        clueEn: "Every route is exposed except the path beneath the street.",
        options: ["roof", "alley", "tunnel"],
        inputKind: "choice" as const,
      },
    ][pick] as LocalHeistPuzzle;
  if (stage === 2)
    return [
      {
        id: "signal_moon",
        answer: "moon",
        clueAr: "الإشارة هي الشيء الذي يضيء السماء بعد الغروب.",
        clueEn: "The signal is the light that hangs in the sky after sunset.",
        options: ["moon", "ember", "echo"],
        inputKind: "choice" as const,
      },
      {
        id: "signal_ember",
        answer: "ember",
        clueAr: "الإشارة هي آخر ضوء دافئ بعد هدوء النار.",
        clueEn: "The signal is the last warm glow after the fire settles.",
        options: ["moon", "ember", "echo"],
        inputKind: "choice" as const,
      },
      {
        id: "signal_echo",
        answer: "echo",
        clueAr: "الإشارة صوت يعود من غير متكلم جديد.",
        clueEn: "The signal is a sound that returns without a new speaker.",
        options: ["moon", "ember", "echo"],
        inputKind: "choice" as const,
      },
    ][pick] as LocalHeistPuzzle;
  if (stage === 3) {
    const code = Array.from({ length: 4 }, () =>
      String(shuffleLocalSharedItems([1, 2, 3, 4])[0] ?? 1),
    ).join("");
    return {
      id: `laser_${code}`,
      answer: code,
      clueAr: `تسلسل شبكة الليزر: ${code}`,
      clueEn: `Laser-grid sequence: ${code}`,
      options: [],
      inputKind: "code",
    };
  }
  return [
    {
      id: "exit_bridge",
      answer: "bridge",
      clueAr: "قارب النهر متوقف والسوق مزدحم؛ الخروج فوق الماء.",
      clueEn:
        "The river boat is stalled and the market is crowded; extraction is above the water.",
      options: ["bridge", "river", "market"],
      inputKind: "choice" as const,
    },
    {
      id: "exit_river",
      answer: "river",
      clueAr: "الجسر مراقب والسوق مغلق؛ الخروج يتحرك مع التيار.",
      clueEn:
        "The bridge is watched and the market is closed; extraction moves with the current.",
      options: ["bridge", "river", "market"],
      inputKind: "choice" as const,
    },
    {
      id: "exit_market",
      answer: "market",
      clueAr: "الجسر والنهر مراقبان؛ اختفوا وسط الحشود.",
      clueEn: "The bridge and river are watched; disappear into the crowd.",
      options: ["bridge", "river", "market"],
      inputKind: "choice" as const,
    },
  ][pick] as LocalHeistPuzzle;
}

function LocalMidnightHeist({
  pool,
  state,
  lang,
}: {
  pool: LocalSharedItem[];
  state: AppState;
  lang: Lang;
}) {
  const [themes] = useState(() => shuffleLocalSharedItems(pool).slice(0, 4));
  const themedPuzzle = (stage: number) => {
    const base = localHeistPuzzle(stage);
    const theme = themes[stage - 1];
    return theme
      ? {
          ...base,
          clueAr: `${theme.textAr} — ${base.clueAr}`,
          clueEn: `${theme.textEn} — ${base.clueEn}`,
        }
      : base;
  };
  const [phase, setPhase] = useState<LocalHeistPhase>("guide");
  const [stage, setStage] = useState(1);
  const [attempt, setAttempt] = useState(1);
  const [score, setScore] = useState(0);
  const [puzzle, setPuzzle] = useState(() => themedPuzzle(1));
  const [code, setCode] = useState("");
  const [lastResult, setLastResult] = useState<
    "solved" | "retry" | "changed" | "soft_pass" | null
  >(null);
  const [journey, setJourney] = useState<LocalHeistJourney[]>([]);
  const firstGuide: PlayerSlot = "player1";
  const guide: PlayerSlot = stage % 2 === 1 ? firstGuide : "player2";
  const operative: PlayerSlot = guide === "player1" ? "player2" : "player1";
  const stageNames =
    lang === "ar"
      ? ["الاستطلاع", "الإشارة", "شبكة الليزر", "الخروج"]
      : ["Recon", "Signal", "Laser Grid", "Extraction"];
  const advance = (result: "solved" | "soft_pass") => {
    setJourney((items) => [...items, { stage, result }]);
    if (result === "solved") setScore((value) => value + 100);
    if (stage >= 4) {
      setPhase("done");
      return;
    }
    const nextStage = stage + 1;
    setStage(nextStage);
    setAttempt(1);
    setPuzzle(themedPuzzle(nextStage));
    setCode("");
    setLastResult(null);
    setPhase("guide");
  };
  const submit = (answer: string) => {
    if (answer === puzzle.answer) {
      setLastResult("solved");
      setPhase("result");
    } else {
      setAttempt((value) => value + 1);
      setLastResult("retry");
      setCode("");
      setPhase("guide");
    }
  };
  const change = () => {
    setPuzzle(themedPuzzle(stage));
    setAttempt((value) => value + 1);
    setCode("");
    setLastResult("changed");
    setPhase("guide");
  };
  const softPass = () => {
    setLastResult("soft_pass");
    advance("soft_pass");
  };

  if (phase === "heist_handoff")
    return (
      <Handoff
        lang={lang}
        name={playerName(state, operative)}
        onReady={() => setPhase("operative")}
      />
    );
  if (phase === "done")
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-10 text-primary" />
          <h2 className="text-h2">
            {lang === "ar" ? "المهمة اكتملت" : "Mission complete"}
          </h2>
          <Pill tone="gold">
            {lang === "ar" ? `${score} نقطة تعاون` : `${score} co-op points`}
          </Pill>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "لا يوجد فائز فردي، ولم يتم حفظ أي دليل أو إجابة. النقاط للمرح فقط وليست موافقة تنفيذ."
              : "There is no individual winner, and no clue or answer was saved. Points are only for fun and never execution consent."}
          </p>
        </Panel>
        {journey.map((item) => (
          <Panel
            key={item.stage}
            className="flex items-center justify-between p-3"
          >
            <span className="text-xs font-bold">
              {lang === "ar" ? `المرحلة ${item.stage}` : `Stage ${item.stage}`}
            </span>
            <Pill tone="muted">
              {item.result === "solved"
                ? lang === "ar"
                  ? "تم الحل"
                  : "Solved"
                : lang === "ar"
                  ? "تمرير هادئ"
                  : "Soft Pass"}
            </Pill>
          </Panel>
        ))}
        <FinalGameReward gameId="midnight_heist" state={state} lang={lang} />
      </div>
    );
  const controls = (
    <div className="grid grid-cols-2 gap-2">
      <AhButton size="sm" variant="outline" onClick={change}>
        {lang === "ar" ? "تغيير" : "Change"}
      </AhButton>
      <AhButton size="sm" variant="ghost" onClick={softPass}>
        {lang === "ar" ? "تمرير هادئ" : "Soft Pass"}
      </AhButton>
    </div>
  );
  if (phase === "guide")
    return (
      <div className="space-y-4">
        <Panel className="space-y-4 text-center">
          <AppIcon
            name="SearchCheck"
            className="mx-auto size-10 text-primary"
          />
          <Pill tone="gold">
            {stageNames[stage - 1]} ·{" "}
            {lang === "ar" ? `محاولة ${attempt}` : `Attempt ${attempt}`}
          </Pill>
          <h2 className="text-h3">
            {playerName(state, guide)} · {lang === "ar" ? "المرشد" : "Guide"}
          </h2>
          <p className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm font-bold">
            {lang === "ar" ? puzzle.clueAr : puzzle.clueEn}
          </p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "اشرح الدليل بالكلام من غير عرض الشاشة أو قول الإجابة مباشرة."
              : "Describe the clue aloud without showing the screen or stating the answer."}
          </p>
          <AhButton block onClick={() => setPhase("heist_handoff")}>
            {lang === "ar" ? "سلّم الهاتف للمنفّذ" : "Pass to operative"}
          </AhButton>
        </Panel>
        {lastResult ? (
          <Panel className="text-center text-xs text-muted-foreground">
            {lastResult === "retry"
              ? lang === "ar"
                ? "محاولة جديدة بلا خصم"
                : "Retry without penalty"
              : lang === "ar"
                ? "تم تغيير اللغز"
                : "Puzzle changed"}
          </Panel>
        ) : null}
        {controls}
      </div>
    );
  if (phase === "result")
    return (
      <div className="space-y-4">
        <Panel className="space-y-3 text-center">
          <Sparkles className="mx-auto size-8 text-primary" />
          <h2 className="text-h3">
            {lang === "ar" ? "تم حل المرحلة" : "Stage solved"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {lang === "ar"
              ? "النتيجة جماعية، والإجابة لم تُحفظ."
              : "The result is cooperative and the answer was not saved."}
          </p>
          <AhButton block onClick={() => advance("solved")}>
            {stage >= 4
              ? lang === "ar"
                ? "إنهاء المهمة"
                : "Finish mission"
              : lang === "ar"
                ? "المرحلة التالية"
                : "Next stage"}
          </AhButton>
        </Panel>
      </div>
    );
  return (
    <div className="space-y-4">
      <Panel className="space-y-4 text-center">
        <AppIcon name="Target" className="mx-auto size-10 text-primary" />
        <Pill tone="gold">
          {stageNames[stage - 1]} ·{" "}
          {lang === "ar" ? `محاولة ${attempt}` : `Attempt ${attempt}`}
        </Pill>
        <h2 className="text-h3">
          {playerName(state, operative)} ·{" "}
          {lang === "ar" ? "المنفّذ" : "Operative"}
        </h2>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "استمع للمرشد واختر. الإجابة الصحيحة لا تظهر هنا، والخطأ بلا خسارة."
            : "Listen to the guide and choose. The answer is not shown here, and misses carry no loss."}
        </p>
        {puzzle.inputKind === "code" ? (
          <>
            <input
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/[^1-4]/g, "").slice(0, 4))
              }
              inputMode="numeric"
              aria-label="Laser sequence"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-xl font-black tracking-[0.5em]"
            />
            <AhButton
              block
              disabled={code.length !== 4}
              onClick={() => submit(code)}
            >
              {lang === "ar" ? "ثبّت التسلسل" : "Lock sequence"}
            </AhButton>
          </>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {puzzle.options.map((option) => (
              <AhButton
                key={option}
                size="sm"
                variant="outline"
                onClick={() => submit(option)}
              >
                {LOCAL_HEIST_CHOICES[option]?.[lang] ?? option}
              </AhButton>
            ))}
          </div>
        )}
      </Panel>
      {controls}
    </div>
  );
}
