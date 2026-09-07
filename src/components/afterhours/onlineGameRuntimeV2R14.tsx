import { useState } from "react";
import {
  Check,
  DoorOpen,
  EyeOff,
  Images,
  LockKeyhole,
  MoonStar,
  Play,
  ScrollText,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R13RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R13";
import { getDareById, dareText } from "@/lib/game/dares";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { MIDNIGHT_DRAFT_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  endRemoteMidnightDraftV2,
  normalizeMidnightDraftItem,
  pickRemoteMidnightDraftV2,
  startRemoteMidnightDraftV2,
  useRemoteMidnightDraftV2,
  type MidnightDraftItem,
  type MidnightDraftRuntime,
} from "@/lib/remote/remoteMidnightDraftV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteMidnightDraftV2(
    session.currentGame === MIDNIGHT_DRAFT_GAME_ID ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = lobby.status?.lockedGame ?? null;
  const isSelection = !session.currentGame && locked === MIDNIGHT_DRAFT_GAME_ID;
  const isRuntime = session.currentGame === MIDNIGHT_DRAFT_GAME_ID;

  if (!isSelection && !isRuntime) {
    return <R13RuntimePanel session={session} lang={lang} />;
  }

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "مسودة منتصف الليل" : "Midnight Draft"}</SectionTitle>
        <Panel className="space-y-4 border-primary/35 text-center">
          <MoonStar className="mx-auto size-9 text-primary" />
          <div>
            <p className="text-lg font-bold">
              {lang === "ar" ? "اختار في السر ومرّر الباقي" : "Pick privately, then pass the rest"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "كل واحد يبدأ بحزمة خاصة من 3 عناصر. في كل جولة تختار عنصرًا في السر، وبعد ما الاختيارين يتقفلوا يظهر المختاران فقط وتنتقل بقية حزمتك لشريكك."
                : "Each partner starts with a private three-item pack. Pick one secretly each round; after both picks lock, only the picks are revealed and the remaining pack passes to your partner."}
            </p>
          </div>
          <p className="rounded-xl bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "أي عنصر مختار يظل اقتراحًا للسهرة وليس موافقة مسبقة على تنفيذه. التخطي وإنهاء اللعبة متاحان بلا عقوبة."
              : "Every drafted item remains a suggestion, never advance consent to execute it. Skip and end-game stay penalty-free."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await startRemoteMidnightDraftV2(session.sessionId, session.revision);
              setLocalError(result.error);
              setBusy(false);
            }}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري توزيع الحزم…" : "Dealing packs…") : (lang === "ar" ? "ابدأ المسودة" : "Start draft")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && (!api.runtime || !api.assets)) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة المسودة…" : "Syncing draft…"}</Panel>;
  }
  if (!api.runtime || !api.assets) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة المسودة…" : "Waiting for draft state…"}</Panel>;
  }

  const phase = stringValue(api.runtime.state["phase"]);
  const drafted = draftedItems(api.runtime.state["draftedItems"]);
  const lastRound = objectValue(api.runtime.state["lastRound"]);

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
        <SectionTitle>{lang === "ar" ? "مسودة منتصف الليل" : "Midnight Draft"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {lang === "ar"
            ? `جولة ${Math.min(api.assets.roundIndex + 1, 3)} / 3`
            : `Round ${Math.min(api.assets.roundIndex + 1, 3)} / 3`}
        </span>
      </div>

      {api.runtime.status === "completed" || phase === "complete" ? (
        <CompletedDraft drafted={drafted} lang={lang} />
      ) : (
        <>
          {lastRound ? <LastRoundPanel value={lastRound} lang={lang} /> : null}
          <DraftRound
            runtime={api.runtime}
            pack={api.assets.myPack}
            myLocked={api.assets.myPickLocked}
            partnerLocked={api.assets.partnerPickLocked}
            busy={busy}
            lang={lang}
            onPick={(key) => run(async () => {
              const result = await pickRemoteMidnightDraftV2(api.runtime as MidnightDraftRuntime, key);
              return { error: result.error };
            })}
          />
        </>
      )}

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
        onClick={() => run(() => endRemoteMidnightDraftV2(api.runtime?.sessionId ?? session.sessionId, api.runtime?.sessionRevision ?? session.revision))}
      >
        <DoorOpen className="size-4" />
        {api.runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء المسودة بدون عقوبة" : "End draft without penalty")}
      </AhButton>

      {localError || api.error ? <ErrorText text={localError ?? api.error ?? ""} /> : null}
    </section>
  );
}

function DraftRound({
  pack,
  myLocked,
  partnerLocked,
  busy,
  lang,
  onPick,
}: {
  runtime: MidnightDraftRuntime;
  pack: MidnightDraftItem[];
  myLocked: boolean;
  partnerLocked: boolean;
  busy: boolean;
  lang: Lang;
  onPick: (key: string) => void;
}) {
  if (myLocked) {
    return (
      <Panel className="space-y-4 border-primary/35 text-center">
        <LockKeyhole className="mx-auto size-8 text-primary" />
        <p className="font-bold">{lang === "ar" ? "اختيارك اتقفل في السر" : "Your pick is privately locked"}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "شريكك يعرف فقط إنك اخترت، ولا يرى العنصر قبل ما يقفل اختياره."
            : "Your partner only sees that you locked a pick, never the item before their own pick locks."}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <StatusPill ok text={lang === "ar" ? "اختياري جاهز" : "My pick ready"} />
          <StatusPill ok={partnerLocked} text={lang === "ar" ? "اختيار الشريك" : "Partner pick"} />
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel className="space-y-2 border-accent/30 text-center">
        <EyeOff className="mx-auto size-7 text-primary" />
        <p className="font-bold">{lang === "ar" ? "دي حزمتك الخاصة للجولة" : "This round's pack is private to you"}</p>
        <p className="text-xs text-muted-foreground">
          {lang === "ar"
            ? "اختار عنصرًا واحدًا. الباقي هينتقل لشريكك بعد قفل الاختيارين."
            : "Choose one item. The rest passes to your partner after both picks lock."}
        </p>
      </Panel>

      {pack.length ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {pack.map((item) => (
            <button
              key={itemKey(item)}
              type="button"
              disabled={busy}
              onClick={() => onPick(itemKey(item))}
              className="rounded-2xl text-start transition hover:-translate-y-0.5 disabled:opacity-50"
            >
              <DraftItemCard item={item} lang={lang} />
              <span className="mt-2 flex items-center justify-center gap-1 text-xs font-bold text-primary">
                <Check className="size-3.5" />
                {lang === "ar" ? "اختار العنصر" : "Draft this item"}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Panel className="text-center text-xs text-muted-foreground">
          {lang === "ar" ? "لا توجد عناصر متبقية في الحزمة؛ يمكنك تخطي الجولة." : "No items remain in this pack; you can skip the round."}
        </Panel>
      )}

      <AhButton variant="outline" block disabled={busy} onClick={() => onPick("skip")}>
        {lang === "ar" ? "تخطي الجولة بدون عقوبة" : "Skip round without penalty"}
      </AhButton>
    </div>
  );
}

function LastRoundPanel({ value, lang }: { value: JsonObject; lang: Lang }) {
  const p1 = normalizeMidnightDraftItem(value["player1"]);
  const p2 = normalizeMidnightDraftItem(value["player2"]);
  return (
    <Panel className="space-y-3 border-primary/25">
      <div className="flex items-center justify-center gap-2">
        <Shuffle className="size-4 text-primary" />
        <p className="text-sm font-bold">{lang === "ar" ? "اختيارات الجولة السابقة" : "Previous round picks"}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {p1 ? <DraftItemCard item={p1} lang={lang} compact /> : <Skipped lang={lang} />}
        {p2 ? <DraftItemCard item={p2} lang={lang} compact /> : <Skipped lang={lang} />}
      </div>
      <p className="text-center text-[11px] text-muted-foreground">
        {lang === "ar" ? "تم تمرير العناصر غير المختارة للشريك." : "Every unpicked item has passed to the other partner."}
      </p>
    </Panel>
  );
}

function CompletedDraft({ drafted, lang }: { drafted: Array<{ slot: string; item: MidnightDraftItem }>; lang: Lang }) {
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 border-primary/40 text-center">
        <Sparkles className="mx-auto size-9 text-primary" />
        <p className="text-xl font-bold">{lang === "ar" ? "اكتملت مسودة منتصف الليل" : "Midnight Draft complete"}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? `خرجت المسودة بـ${drafted.length} اختيارات. كلها اقتراحات للسهرة وليست موافقة مسبقة على التنفيذ.`
            : `The draft produced ${drafted.length} picks. Every pick is a suggestion, never advance consent to execute it.`}
        </p>
      </Panel>
      {drafted.length ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {drafted.map((entry, index) => (
            <div key={`${entry.slot}:${itemKey(entry.item)}:${index}`}>
              <p className="mb-1 text-center text-[10px] font-bold text-muted-foreground">
                {lang === "ar" ? `اختيار ${index + 1}` : `Pick ${index + 1}`}
              </p>
              <DraftItemCard item={entry.item} lang={lang} />
            </div>
          ))}
        </div>
      ) : (
        <Panel className="text-center text-sm text-muted-foreground">
          {lang === "ar" ? "تم تخطي الجولات الثلاث، وده اختيار طبيعي بدون أي عقوبة." : "All three rounds were skipped, with no penalty."}
        </Panel>
      )}
      <Panel className="text-center text-[11px] leading-relaxed text-muted-foreground">
        {lang === "ar"
          ? "قبل استخدام أي اختيار: القبول والتغيير والتخطي تظل متاحة دائمًا."
          : "Before using any pick, Accept / Change / Skip must remain available."}
      </Panel>
    </div>
  );
}

function DraftItemCard({ item, lang, compact = false }: { item: MidnightDraftItem; lang: Lang; compact?: boolean }) {
  if (item.kind === "position") {
    return (
      <Panel className="overflow-hidden p-2">
        <img
          src={getPositionImageUrl(Number(item.id))}
          alt={`#${item.id}`}
          className={`mx-auto w-full rounded-xl object-contain ${compact ? "max-h-40" : "max-h-[46vh]"}`}
          loading="lazy"
        />
        <p className="mt-1 text-center text-[10px] font-bold text-muted-foreground">#{item.id}</p>
      </Panel>
    );
  }
  if (item.kind === "dare") {
    const dare = getDareById(item.id);
    return (
      <Panel className="space-y-2 text-start">
        <div className="flex items-center gap-2 text-[10px] font-bold text-primary">
          <Images className="size-3.5" />
          {lang === "ar" ? "تحدي" : "Dare"}
        </div>
        <p className="text-sm leading-relaxed">{dare ? dareText(dare, lang) : item.id}</p>
      </Panel>
    );
  }
  return (
    <Panel className="space-y-2 text-start">
      <div className="flex items-center gap-2 text-[10px] font-bold text-primary">
        <ScrollText className="size-3.5" />
        {lang === "ar" ? "حكم خاص" : "Private command"}
      </div>
      <p className="text-sm leading-relaxed">{item.text ?? (lang === "ar" ? "حكم السهرة" : "Night command")}</p>
    </Panel>
  );
}

function Skipped({ lang }: { lang: Lang }) {
  return <Panel className="text-center text-xs text-muted-foreground">{lang === "ar" ? "تم التخطي بدون عقوبة" : "Skipped without penalty"}</Panel>;
}

function StatusPill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-center font-semibold ${ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground"}`}>
      {ok ? "✓ " : "• "}{text}
    </div>
  );
}

function ErrorText({ text }: { text: string }) {
  return <p className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-3 py-2 text-xs font-semibold text-destructive">{text}</p>;
}

function itemKey(item: MidnightDraftItem) {
  return `${item.kind}:${item.id}`;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}

function draftedItems(value: unknown): Array<{ slot: string; item: MidnightDraftItem }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return [];
    const raw = entry as Record<string, unknown>;
    const item = normalizeMidnightDraftItem(raw["item"]);
    return item ? [{ slot: typeof raw["slot"] === "string" ? raw["slot"] : "", item }] : [];
  });
}
