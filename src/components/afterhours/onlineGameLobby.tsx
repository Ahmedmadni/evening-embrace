import { useState } from "react";
import {
  Brain,
  CheckCircle2,
  Dices,
  Flame,
  Gavel,
  Handshake,
  LayoutGrid,
  Layers3,
  Link2,
  LockKeyhole,
  MessageCircleQuestion,
  MoonStar,
  Radio,
  ScrollText,
  Swords,
  Trophy,
  Target,
  UsersRound,
} from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { GameHelpHoldIcon } from "@/components/afterhours/gameHelpHold";
import { OnlineGameRuntimeV2Panel } from "@/components/afterhours/onlineGameRuntimeV2R23";
import type { GameHelpId } from "@/lib/game/gameHelp";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  DICE_DUEL_GAME_ID,
  LAST_CARD_STANDING_GAME_ID,
  MIDNIGHT_DRAFT_GAME_ID,
  INTIMACY_SYNC_GAME_ID,
  SECRET_SEQUENCE_GAME_ID,
  SECRET_AUCTION_GAME_ID,
  THE_DEAL_GAME_ID,
  CHAIN_REACTION_GAME_ID,
  MIDNIGHT_MEMORY_GAME_ID,
  DOUBLE_OR_NOTHING_GAME_ID,
  CROSSROADS_GAME_ID,
  THE_VAULT_GAME_ID,
  MIDNIGHT_HEIST_GAME_ID,
  useRemoteGameLobby,
  type RemoteLobbyGameId,
} from "@/lib/remote/gameLobby";

type LobbyCardGameId = RemoteLobbyGameId | typeof LAST_CARD_STANDING_GAME_ID | typeof DICE_DUEL_GAME_ID | "secret_sequence" | "midnight_draft" | "intimacy_sync" | "secret_auction" | "the_deal" | "chain_reaction" | "midnight_memory" | "double_or_nothing" | "crossroads" | "the_vault" | "midnight_heist";

const GAMES: Array<{
  id: LobbyCardGameId;
  icon: typeof Dices;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
}> = [
  { id: "board", icon: Dices, ar: "لوحة اللعب", en: "Game Board", descAr: "جولات وحركة ومفاجآت ونقاط بينكم.", descEn: "Turns, movement, surprises and shared scoring." },
  { id: DICE_DUEL_GAME_ID, icon: Swords, ar: "مبارزة النرد", en: "Dice Duel", descAr: "مخاطرة وتثبيت نقاط بنرد السيرفر لحد ما واحد يوصل للهدف.", descEn: "Push your luck, bank points, and race to the target with server dice." },
  { id: "know_me", icon: Brain, ar: "اعرفني", en: "Know Me", descAr: "تخمن إجابة الطرف التاني وتشوفوا مين يعرف مين أكتر.", descEn: "Guess your partner's answer and see who knows whom best." },
  { id: "truth", icon: MessageCircleQuestion, ar: "الصراحة", en: "Truth", descAr: "أسئلة مباشرة بالتبادل، مع إمكانية التخطي في أي وقت.", descEn: "Direct alternating questions with an always-available skip." },
  { id: "dare", icon: Flame, ar: "التحديات", en: "Dares", descAr: "تحديات من المستوى المتوافق عليه فقط.", descEn: "Dares limited to your mutually accepted level." },
  { id: "positions", icon: LayoutGrid, ar: "الوضعيات", en: "Positions", descAr: "اختيار بطاقات الوضعيات من الليلة المشتركة.", descEn: "Choose position cards within your shared night settings." },
  { id: LAST_CARD_STANDING_GAME_ID, icon: Trophy, ar: "الكارت الأخير", en: "Last Card Standing", descAr: "بطولة 8 كروت: اختيارات سرية وكشف متزامن حتى يتبقى بطل واحد بينكم.", descEn: "An 8-card tournament with private votes and simultaneous reveals until one couple champion remains." },
  { id: "commands", icon: ScrollText, ar: "الأحكام", en: "Commands", descAr: "أحكامكم الشخصية المحفوظة والمختارة للسهرة.", descEn: "Your personal saved commands selected for this night." },
  { id: "secret_sequence", icon: LockKeyhole, ar: "الخطة السرية", en: "Secret Sequence", descAr: "كل واحد يبني 3 مراحل في السر، وبعدها تكشفوا وتختاروا معًا مرحلة بمرحلة.", descEn: "Each partner builds three private stages, then you reveal and match choices one stage at a time." },
  { id: MIDNIGHT_DRAFT_GAME_ID, icon: MoonStar, ar: "مسودة منتصف الليل", en: "Midnight Draft", descAr: "3 جولات: اختار عنصرًا في السر ومرّر بقية حزمتك لشريكك.", descEn: "Three private-pick rounds where every unpicked item passes to your partner." },
  { id: INTIMACY_SYNC_GAME_ID, icon: Radio, ar: "تزامن الحميمية", en: "Intimacy Sync", descAr: "5 جولات متزامنة: اختيارات سرية خلال 15 ثانية وكشف معًا.", descEn: "Five synchronized rounds with 15-second private choices and simultaneous reveals." },
  { id: SECRET_AUCTION_GAME_ID, icon: Gavel, ar: "المزاد السري", en: "Secret Auction", descAr: "5 جولات بمزايدات سرية و100 رقاقة لكل طرف؛ No Bid متاح دائمًا.", descEn: "Five private-bid rounds with 100 chips each and an always-available No Bid." },
  { id: THE_DEAL_GAME_ID, icon: Handshake, ar: "الصفقة", en: "The Deal", descAr: "5 بطاقات سرية لكل طرف: اعرضوا القيم فقط، وفاوضوا على التبديل عبر 5 جولات.", descEn: "Five private cards each: reveal values only and negotiate swaps across five rounds." },
  { id: CHAIN_REACTION_GAME_ID, icon: Link2, ar: "سلسلة التفاعل", en: "Chain Reaction", descAr: "ابنوا سلسلة تعاونية، وارفعوا المعامل ثم اختاروا سرًا Cash Out أو Continue.", descEn: "Build a cooperative combo, raise the multiplier, then privately choose Cash Out or Continue." },
  { id: MIDNIGHT_MEMORY_GAME_ID, icon: MoonStar, ar: "ذاكرة منتصف الليل", en: "Midnight Memory", descAr: "شبكة 4×4: اكشفوا الأزواج واجمعوا النقاط والقوى وبطاقات Final Reward Pool.", descEn: "A 4×4 memory grid with points, powers, and a consent-safe Final Reward Pool." },
  { id: DOUBLE_OR_NOTHING_GAME_ID, icon: Dices, ar: "ضاعف أو لا شيء", en: "Double or Nothing", descAr: "5 مواجهات: Modifier سري، Risk أو Safe، وFire Tokens لإعادة الرمية.", descEn: "Five matches with private modifiers, Risk or Safe, and Fire Token rerolls." },
  { id: CROSSROADS_GAME_ID, icon: Link2, ar: "مفترق الطرق", en: "Crossroads", descAr: "5 فصول واختيارات سرية تصنع مسارًا مشتركًا بلا خسارة أو ضغط.", descEn: "Five chapters of private choices that build a shared, pressure-free path." },
  { id: THE_VAULT_GAME_ID, icon: LockKeyhole, ar: "الخزنة", en: "The Vault", descAr: "تعاونوا لفتح شفرة ونرد ومفتاح سري عبر ثلاث آليات مستقرة.", descEn: "Cooperate across code, dice, and secret-key locks built on proven mechanics." },
  { id: MIDNIGHT_HEIST_GAME_ID, icon: Target, ar: "سرقة منتصف الليل", en: "Midnight Heist", descAr: "4 مراحل غير متماثلة: مرشد يرى الدليل ومنفّذ يختار، مع تبديل الأدوار.", descEn: "Four asymmetric stages: one Guide sees the clue, one Operative acts, and roles alternate." },
  { id: "mixed", icon: Layers3, ar: "ليلة مختلطة", en: "Mixed Night", descAr: "مزيج من الوضعيات والأحكام في نفس الجولة.", descEn: "A mix of positions and commands in one flow." },
];

function helpIdForGame(gameId: LobbyCardGameId): GameHelpId {
  return gameId as GameHelpId;
}

export function OnlineGameLobbyPanel({
  session,
  lang,
}: {
  session: RemoteNightSessionV2;
  lang: "ar" | "en";
}) {
  if (session.currentGame) {
    const activeGame = GAMES.find((game) => game.id === String(session.currentGame)) ?? null;
    return (
      <>
        {activeGame ? (
          <div className="mt-4 flex justify-end">
            <div className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-2 text-[11px] font-semibold text-muted-foreground shadow-sm">
              <span>{lang === "ar" ? "اضغط باستمرار لطريقة اللعب" : "Hold for how to play"}</span>
              <GameHelpHoldIcon gameId={helpIdForGame(activeGame.id)} lang={lang} compact />
            </div>
          </div>
        ) : null}
        <OnlineGameRuntimeV2Panel session={session} lang={lang} />
      </>
    );
  }
  return <GameLobbySelection session={session} lang={lang} />;
}

function GameLobbySelection({ session, lang }: { session: RemoteNightSessionV2; lang: "ar" | "en" }) {
  const {
    status,
    loading,
    error,
    proposeGame,
    confirmGame,
  } = useRemoteGameLobby(session.sessionId, session.revision);
  const [actionGame, setActionGame] = useState<LobbyCardGameId | null>(null);
  const [confirming, setConfirming] = useState(false);

  const proposed = GAMES.find((game) => game.id === String(status?.proposedGame ?? "")) ?? null;
  const locked = GAMES.find((game) => game.id === String(status?.lockedGame ?? "")) ?? null;
  const ProposedIcon = proposed?.icon ?? Dices;

  return (
    <section className="mt-7 space-y-5">
      <SectionTitle>{lang === "ar" ? "اختاروا اللعبة معًا" : "Choose the game together"}</SectionTitle>

      <Panel className="space-y-3 border-primary/30">
        <div className="flex items-start gap-3">
          <UsersRound className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold">{lang === "ar" ? "اقتراح واحد وتأكيد من الطرفين" : "One proposal, confirmed by both"}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "أي طرف يقدر يقترح لعبة. اختيار لعبة مختلفة يلغي تأكيد اللعبة السابقة تلقائيًا، ومفيش لعبة تعتمد غير بعد موافقة الطرفين على نفس الاقتراح."
                : "Either partner can propose a game. A different proposal automatically clears the old confirmation, and nothing is locked until both confirm the same proposal."}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <LobbyPill ok={status?.myConfirmed === true} text={lang === "ar" ? "تأكيدي" : "My confirmation"} />
          <LobbyPill ok={status?.partnerConfirmed === true} text={lang === "ar" ? "تأكيد الطرف التاني" : "Partner confirmation"} />
        </div>
      </Panel>

      {loading && !status ? (
        <Panel className="text-sm text-muted-foreground">
          {lang === "ar" ? "جاري تجهيز قائمة الألعاب…" : "Loading game lobby…"}
        </Panel>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {GAMES.map((game) => {
          const Icon = game.icon;
          const legacyTypedId = game.id as RemoteLobbyGameId;
          const allowed = status?.allowedGameIds.includes(legacyTypedId) ?? false;
          const selected = String(status?.proposedGame ?? "") === game.id;
          const busy = actionGame === game.id;

          return (
            <Panel
              key={game.id}
              className={`space-y-3 p-4 ${selected ? "border-primary/60 bg-primary/[0.05]" : ""} ${allowed ? "" : "opacity-60"}`}
            >
              <div className="flex items-start gap-3">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{lang === "ar" ? game.ar : game.en}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? game.descAr : game.descEn}</p>
                </div>
                <GameHelpHoldIcon gameId={helpIdForGame(game.id)} lang={lang} compact />
              </div>

              {!allowed ? (
                <p className="rounded-lg bg-muted px-3 py-2 text-[11px] font-semibold text-muted-foreground">
                  {lang === "ar" ? "غير متاحة حسب اختياراتكم المشتركة الليلة" : "Unavailable under tonight's mutual choices"}
                </p>
              ) : null}

              <AhButton
                block
                size="sm"
                variant={selected ? "outline" : "wine"}
                disabled={!allowed || busy || selected}
                onClick={async () => {
                  setActionGame(game.id);
                  await proposeGame(legacyTypedId);
                  setActionGame(null);
                }}
              >
                {busy
                  ? (lang === "ar" ? "جاري الاقتراح…" : "Proposing…")
                  : selected
                    ? (lang === "ar" ? "اللعبة المقترحة" : "Current proposal")
                    : (lang === "ar" ? "اقترح اللعبة دي" : "Propose this game")}
              </AhButton>
            </Panel>
          );
        })}
      </div>

      {proposed && status ? (
        <Panel className="space-y-4 border-accent/35">
          <div className="flex items-start gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <ProposedIcon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "الاقتراح الحالي" : "Current proposal"}</p>
              <p className="mt-0.5 text-base font-bold">{lang === "ar" ? proposed.ar : proposed.en}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {status.proposedByMe
                  ? (lang === "ar" ? "أنت اقترحت اللعبة دي، وده محسوب كتأكيدك عليها." : "You proposed this game, which counts as your confirmation.")
                  : (lang === "ar" ? "الطرف التاني اقترح اللعبة دي. راجعها وأكد لو مناسبة." : "Your partner proposed this game. Review it and confirm if it works for you.")}
              </p>
            </div>
            <GameHelpHoldIcon gameId={helpIdForGame(proposed.id)} lang={lang} compact />
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <LobbyPill ok={status.myConfirmed} text={lang === "ar" ? "أنا موافق" : "I confirm"} />
            <LobbyPill ok={status.partnerConfirmed} text={lang === "ar" ? "الطرف التاني موافق" : "Partner confirms"} />
          </div>

          <AhButton
            block
            variant={status.myConfirmed ? "outline" : "gold"}
            disabled={confirming}
            onClick={async () => {
              setConfirming(true);
              await confirmGame(!status.myConfirmed);
              setConfirming(false);
            }}
          >
            <CheckCircle2 className="size-4" />
            {status.myConfirmed
              ? (lang === "ar" ? "اسحب تأكيدي" : "Withdraw my confirmation")
              : (lang === "ar" ? "موافق على اللعبة دي" : "Confirm this game")}
          </AhButton>
        </Panel>
      ) : null}

      {locked && status?.bothConfirmed ? (
        <>
          <Panel className="space-y-2 border-primary/50 text-center">
            <CheckCircle2 className="mx-auto size-7 text-primary" />
            <div className="flex items-center justify-center gap-2">
              <p className="text-sm font-bold">{lang === "ar" ? "تم اعتماد اللعبة من الطرفين" : "Game confirmed by both"}</p>
              <GameHelpHoldIcon gameId={helpIdForGame(locked.id)} lang={lang} compact />
            </div>
            <p className="text-base font-bold">{lang === "ar" ? locked.ar : locked.en}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "اختياركم محفوظ ومقفول على نفس نسخة الاقتراح. تقدروا تغيّروه قبل بدء اللعبة؛ أي اقتراح جديد يلغي التأكيد القديم تلقائيًا."
                : "Your choice is locked to this proposal version. You can still change it before the game starts; a new proposal clears the old confirmation automatically."}
            </p>
          </Panel>
          <OnlineGameRuntimeV2Panel session={session} lang={lang} />
        </>
      ) : null}

      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </section>
  );
}

function LobbyPill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-center font-semibold ${ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground"}`}>
      {ok ? "✓ " : "• "}{text}
    </div>
  );
}
