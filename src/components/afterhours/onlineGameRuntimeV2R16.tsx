import { useEffect, useState } from "react";
import { Coins, DoorOpen, EyeOff, Gavel, Images, Play, ScrollText, Sparkles } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R15RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R15";
import { getDareById, dareText } from "@/lib/game/dares";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { SECRET_AUCTION_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  advanceRemoteSecretAuctionV2,
  bidRemoteSecretAuctionV2,
  endRemoteSecretAuctionV2,
  normalizeSecretAuctionItem,
  startRemoteSecretAuctionV2,
  useRemoteSecretAuctionV2,
  type SecretAuctionItem,
  type SecretAuctionRuntime,
} from "@/lib/remote/remoteSecretAuctionV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteSecretAuctionV2(
    session.currentGame === SECRET_AUCTION_GAME_ID ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = lobby.status?.lockedGame ?? null;
  const isSelection = !session.currentGame && locked === SECRET_AUCTION_GAME_ID;
  const isRuntime = session.currentGame === SECRET_AUCTION_GAME_ID;

  if (!isSelection && !isRuntime) return <R15RuntimePanel session={session} lang={lang} />;

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "المزاد السري" : "Secret Auction"}</SectionTitle>
        <Panel className="space-y-4 border-primary/35 text-center">
          <Gavel className="mx-auto size-9 text-primary" />
          <div>
            <p className="text-lg font-bold">{lang === "ar" ? "زايدوا في السر على اختيارات السهرة" : "Bid privately on tonight's suggestions"}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "خمس جولات و100 رقاقة لكل طرف. يظهر عنصر مشترك، وتقفل كل مزايدة في السر قبل الكشف المتزامن."
                : "Five rounds and 100 chips each. A mutual item appears, and both bids lock privately before simultaneous reveal."}
            </p>
          </div>
          <p className="rounded-xl bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "كل مزايدة مقفلة تُخصم حتى لو لم تفز. خيار بلا مزايدة متاح دائمًا، والفوز اقتراح فقط وليس موافقة على التنفيذ."
              : "Every locked bid is spent, even if it loses. No Bid is always available, and winning is only a suggestion—not execution consent."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await startRemoteSecretAuctionV2(session.sessionId, session.revision);
              setLocalError(result.error);
              setBusy(false);
            }}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري تجهيز المزاد…" : "Preparing auction…") : (lang === "ar" ? "ابدأ المزاد" : "Start auction")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && (!api.runtime || !api.assets)) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة المزاد…" : "Syncing auction…"}</Panel>;
  }
  if (!api.runtime || !api.assets) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة المزاد…" : "Waiting for auction state…"}</Panel>;
  }

  const phase = stringValue(api.runtime.state["phase"]);
  const roundIndex = numberValue(api.runtime.state["roundIndex"]);
  const currentItem = normalizeSecretAuctionItem(api.runtime.state["currentItem"]);
  const chips = objectValue(api.runtime.state["chips"]);
  const myBalance = numberValue(chips?.[api.assets.mySlot]);
  const lastRound = objectValue(api.runtime.state["lastRound"]);
  const wonItems = objectArray(api.runtime.state["wonItems"]);

  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true);
    setLocalError(null);
    const result = await action();
    setLocalError(result.error);
    await api.refresh();
    setBusy(false);
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "المزاد السري" : "Secret Auction"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {lang === "ar" ? `جولة ${Math.min(roundIndex + 1, 5)} / 5` : `Round ${Math.min(roundIndex + 1, 5)} / 5`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <ChipBalance label={lang === "ar" ? "الطرف الأول" : "Player 1"} value={numberValue(chips?.["player1"])} />
        <ChipBalance label={lang === "ar" ? "الطرف الثاني" : "Player 2"} value={numberValue(chips?.["player2"])} />
      </div>

      {api.runtime.status === "completed" || phase === "complete" ? (
        <CompletedAuction wonItems={wonItems} chips={chips} lang={lang} />
      ) : phase === "revealed" && lastRound ? (
        <RevealPanel
          value={lastRound}
          busy={busy}
          lang={lang}
          onAdvance={() => run(async () => {
            const result = await advanceRemoteSecretAuctionV2(api.runtime as SecretAuctionRuntime);
            return { error: result.error };
          })}
        />
      ) : currentItem ? (
        <BidPanel
          item={currentItem}
          balance={myBalance}
          myLocked={api.assets.myBidLocked}
          partnerLocked={api.assets.partnerBidLocked}
          busy={busy}
          roundIndex={roundIndex}
          lang={lang}
          onBid={(bid) => run(async () => {
            const result = await bidRemoteSecretAuctionV2(api.runtime as SecretAuctionRuntime, bid);
            return { error: result.error };
          })}
        />
      ) : null}

      <Panel className="text-center text-[11px] leading-relaxed text-muted-foreground">
        {lang === "ar"
          ? "الفوز لا يغيّر حدود الموافقة: القبول والتغيير والتمرير الهادئ متاحة قبل استخدام أي اقتراح."
          : "Winning never changes consent boundaries: Accept / Change / Soft Pass remain available before using any suggestion."}
      </Panel>

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
        onClick={() => run(() => endRemoteSecretAuctionV2(api.runtime?.sessionId ?? session.sessionId, api.runtime?.sessionRevision ?? session.revision))}
      >
        <DoorOpen className="size-4" />
        {api.runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء المزاد بدون عقوبة" : "End auction without penalty")}
      </AhButton>
      {localError || api.error ? <ErrorText text={localError ?? api.error ?? ""} /> : null}
    </section>
  );
}

function BidPanel({ item, balance, myLocked, partnerLocked, busy, roundIndex, lang, onBid }: {
  item: SecretAuctionItem;
  balance: number;
  myLocked: boolean;
  partnerLocked: boolean;
  busy: boolean;
  roundIndex: number;
  lang: Lang;
  onBid: (bid: number) => void;
}) {
  const [bid, setBid] = useState(0);
  useEffect(() => setBid(0), [roundIndex, balance]);

  if (myLocked) {
    return (
      <div className="space-y-4">
        <AuctionItemCard item={item} lang={lang} />
        <Panel className="space-y-4 border-primary/35 text-center">
          <EyeOff className="mx-auto size-8 text-primary" />
          <p className="font-bold">{lang === "ar" ? "مزايدتك اتقفلت في السر" : "Your bid is privately locked"}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar" ? "شريكك يعرف فقط إنك قفلت، ولا يرى قيمة المزايدة قبل ما يقفل." : "Your partner only knows you locked and cannot see the amount before locking."}
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <StatusPill ok text={lang === "ar" ? "مزايدتي جاهزة" : "My bid ready"} />
            <StatusPill ok={partnerLocked} text={lang === "ar" ? "مزايدة الشريك" : "Partner bid"} />
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AuctionItemCard item={item} lang={lang} />
      <Panel className="space-y-4">
        <div className="flex items-center justify-between"><p className="font-bold">{lang === "ar" ? "مزايدتك السرية" : "Your secret bid"}</p><span className="text-2xl font-black text-primary">{bid}</span></div>
        <input aria-label={lang === "ar" ? "قيمة المزايدة" : "Bid amount"} type="range" min={0} max={balance} step={1} value={bid} onChange={(event) => setBid(Number(event.target.value))} className="w-full accent-primary" />
        <div className="flex justify-between text-[11px] text-muted-foreground"><span>0</span><span>{lang === "ar" ? `رصيدك ${balance}` : `Balance ${balance}`}</span></div>
        <AhButton block disabled={busy} onClick={() => onBid(bid)}><Gavel className="size-4" />{bid === 0 ? (lang === "ar" ? "No Bid — قفل" : "Lock No Bid") : (lang === "ar" ? "اقفل المزايدة" : "Lock bid")}</AhButton>
      </Panel>
    </div>
  );
}

function RevealPanel({ value, busy, lang, onAdvance }: { value: JsonObject; busy: boolean; lang: Lang; onAdvance: () => void }) {
  const item = normalizeSecretAuctionItem(value["item"]);
  const winner = stringValue(value["winnerSlot"]);
  const tie = value["tie"] === true;
  const noBid = value["noBid"] === true;
  return (
    <div className="space-y-4">
      {item ? <AuctionItemCard item={item} lang={lang} /> : null}
      <Panel className="space-y-3 text-center">
        {winner ? <Sparkles className="mx-auto size-9 text-primary" /> : <Gavel className="mx-auto size-8 text-muted-foreground" />}
        <p className="text-xl font-bold">
          {winner
            ? (lang === "ar" ? `${winner === "player1" ? "الطرف الأول" : "الطرف الثاني"} فاز بالمزاد` : `${winner === "player1" ? "Player 1" : "Player 2"} won`)
            : tie
              ? (lang === "ar" ? "تعادل — لا فائز" : "Tie — no winner")
              : noBid
                ? "No Bid"
                : (lang === "ar" ? "لا فائز" : "No winner")}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs"><StatusPill ok={winner === "player1"} text={`${lang === "ar" ? "الطرف الأول" : "Player 1"}: ${numberValue(value["player1Bid"])}`} /><StatusPill ok={winner === "player2"} text={`${lang === "ar" ? "الطرف الثاني" : "Player 2"}: ${numberValue(value["player2Bid"])}`} /></div>
        <p className="text-[11px] text-muted-foreground">{lang === "ar" ? "المزايدتان خُصمتا. البطاقة الفائزة اقتراح فقط." : "Both bids were spent. The winning card is only a suggestion."}</p>
      </Panel>
      <AhButton block disabled={busy} onClick={onAdvance}>{lang === "ar" ? "الجولة التالية" : "Next round"}</AhButton>
    </div>
  );
}

function CompletedAuction({ wonItems, chips, lang }: { wonItems: JsonObject[]; chips: JsonObject | null; lang: Lang }) {
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 border-primary/40 text-center">
        <Sparkles className="mx-auto size-9 text-primary" />
        <p className="text-xl font-bold">{lang === "ar" ? "اكتمل المزاد" : "Auction complete"}</p>
        <p className="text-sm font-bold text-primary">{lang === "ar" ? `${wonItems.length} بطاقات فائزة` : `${wonItems.length} winning cards`}</p>
        <p className="text-xs text-muted-foreground">{lang === "ar" ? `الرصيد المتبقي: ${numberValue(chips?.["player1"])} / ${numberValue(chips?.["player2"])}` : `Remaining chips: ${numberValue(chips?.["player1"])} / ${numberValue(chips?.["player2"])}`}</p>
      </Panel>
      {wonItems.length ? wonItems.map((entry, index) => {
        const item = normalizeSecretAuctionItem(entry["item"]);
        return item ? <div key={`${item.kind}:${item.id}:${index}`} className="space-y-2"><StatusPill ok text={`${entry["winnerSlot"] === "player1" ? (lang === "ar" ? "الطرف الأول" : "Player 1") : (lang === "ar" ? "الطرف الثاني" : "Player 2")} · ${numberValue(entry["winningBid"])}`} /><AuctionItemCard item={item} lang={lang} /></div> : null;
      }) : <Panel className="text-center text-sm text-muted-foreground">{lang === "ar" ? "لا توجد بطاقات فائزة، وده طبيعي تمامًا." : "No winning cards, which is completely fine."}</Panel>}
    </div>
  );
}

function AuctionItemCard({ item, lang }: { item: SecretAuctionItem; lang: Lang }) {
  if (item.kind === "position") return <Panel className="overflow-hidden p-2"><img src={getPositionImageUrl(Number(item.id))} alt={`#${item.id}`} className="mx-auto max-h-[42vh] w-full rounded-xl object-contain" loading="lazy" /><p className="mt-1 text-center text-[10px] font-bold text-muted-foreground">#{item.id}</p></Panel>;
  if (item.kind === "dare") {
    const dare = getDareById(item.id);
    return <Panel className="space-y-2 text-start"><div className="flex items-center gap-2 text-[10px] font-bold text-primary"><Images className="size-3.5" />{lang === "ar" ? "تحدي" : "Dare"}</div><p className="text-sm leading-relaxed">{dare ? dareText(dare, lang) : item.id}</p></Panel>;
  }
  return <Panel className="space-y-2 text-start"><div className="flex items-center gap-2 text-[10px] font-bold text-primary"><ScrollText className="size-3.5" />{lang === "ar" ? "حكم خاص" : "Private command"}</div><p className="text-sm leading-relaxed">{item.text ?? (lang === "ar" ? "حكم السهرة" : "Night command")}</p></Panel>;
}

function ChipBalance({ label, value }: { label: string; value: number }) {
  return <Panel className="flex items-center gap-2 p-3"><Coins className="size-5 text-primary" /><div><p className="text-[10px] text-muted-foreground">{label}</p><p className="font-black">{value}</p></div></Panel>;
}

function StatusPill({ ok, text }: { ok: boolean; text: string }) {
  return <div className={"rounded-xl border px-3 py-2 text-center font-semibold " + (ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground")}>{ok ? "✓ " : "• "}{text}</div>;
}

function ErrorText({ text }: { text: string }) { return <p className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-3 py-2 text-xs font-semibold text-destructive">{text}</p>; }
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
function objectValue(value: unknown): JsonObject | null { return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null; }
function objectArray(value: unknown): JsonObject[] { return Array.isArray(value) ? value.filter((entry): entry is JsonObject => !!entry && typeof entry === "object" && !Array.isArray(entry)) : []; }
