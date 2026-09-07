import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Edit3, LockKeyhole, Plus, Save, Trash2, UsersRound } from "lucide-react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader, SectionTitle } from "@/components/afterhours/base";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/lib/i18n";
import type { CommandIntensity } from "@/lib/game/commandDeck";
import { useRemoteNightInvitations, useRemotePartnerPresence } from "@/lib/remote/nightInvitations";
import {
  usePersonalCommands,
  type CustomNightCommand,
  type PersonalCommandCard,
} from "@/lib/remote/personalCommands";

export const Route = createFileRoute("/night/online/commands")({
  head: () => ({
    meta: [
      { title: "أحكام السهرة — AFTER HOURS" },
      {
        name: "description",
        content: "جهّز أحكام سهرتك أونلاين: اختر من مكتبتك أو اكتب أحكام جديدة قبل بدء الليلة.",
      },
      { property: "og:title", content: "أحكام السهرة — AFTER HOURS" },
      {
        property: "og:description",
        content: "تحضير أحكام الليلة أونلاين قبل بدء اللعب في AFTER HOURS.",
      },
    ],
  }),
  component: OnlineCommandsPage,
});

const INTENSITIES: Array<{ value: CommandIntensity; ar: string; en: string }> = [
  { value: "romantic", ar: "رومانسي", en: "Romantic" },
  { value: "bold", ar: "جريء", en: "Bold" },
  { value: "very_bold", ar: "جريء جدًا", en: "Very bold" },
];

function OnlineCommandsPage() {
  const { lang } = useI18n();
  const { session, loading: sessionLoading } = useRemoteNightInvitations();
  useRemotePartnerPresence(session?.sessionId ?? null, session?.mySlot ?? null);
  const {
    library,
    prep,
    error,
    saveLibraryCard,
    deleteLibraryCard,
    saveSelection,
    setReady,
  } = usePersonalCommands(session?.sessionId ?? null, session?.revision);

  const [selectedSavedIds, setSelectedSavedIds] = useState<string[]>([]);
  const [customCommands, setCustomCommands] = useState<CustomNightCommand[]>([]);
  const [newText, setNewText] = useState("");
  const [newIntensity, setNewIntensity] = useState<CommandIntensity>("romantic");
  const [newSave, setNewSave] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [savingSelection, setSavingSelection] = useState(false);
  const [readyAction, setReadyAction] = useState(false);
  const [editing, setEditing] = useState<PersonalCommandCard | null>(null);
  const [editText, setEditText] = useState("");
  const [editIntensity, setEditIntensity] = useState<CommandIntensity>("romantic");
  const [libraryActionId, setLibraryActionId] = useState<string | null>(null);

  useEffect(() => {
    if (!prep || dirty) return;
    setSelectedSavedIds(
      prep.myCommands
        .map((command) => command.sourceCardId)
        .filter((id): id is string => Boolean(id)),
    );
    setCustomCommands(
      prep.myCommands
        .filter((command) => !command.sourceCardId)
        .map((command) => ({ text: command.text, intensity: command.intensity, save: false })),
    );
  }, [dirty, prep]);

  const activeLibrary = useMemo(() => library.filter((card) => card.active), [library]);
  const totalDraft = selectedSavedIds.length + customCommands.length;

  if (sessionLoading) {
    return <Screen className="flex items-center justify-center"><p className="text-sm text-muted-foreground">{lang === "ar" ? "جاري تجهيز الليلة…" : "Preparing the night…"}</p></Screen>;
  }

  if (!session) {
    return (
      <Screen>
        <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "أحكام السهرة" : "Night commands"} />
        <div className="pt-10">
          <EmptyState
            emoji="Moon"
            title={lang === "ar" ? "مفيش ليلة أونلاين مفتوحة" : "No online night is open"}
            body={lang === "ar" ? "اختار صديق وابعتله دعوة، وبعد ما يقبل تقدروا تجهزوا أحكامكم." : "Invite a friend first. Command preparation opens after acceptance."}
            action={<Link to="/friends" className="text-sm font-semibold text-primary">{lang === "ar" ? "الذهاب للأصدقاء" : "Go to friends"}</Link>}
          />
        </div>
      </Screen>
    );
  }

  const addCustom = () => {
    const text = newText.trim();
    if (!text || totalDraft >= 20) return;
    setCustomCommands((current) => [...current, { text, intensity: newIntensity, save: newSave }]);
    setNewText("");
    setNewIntensity("romantic");
    setNewSave(true);
    setDirty(true);
  };

  const saveDraft = async () => {
    setSavingSelection(true);
    const result = await saveSelection(selectedSavedIds, customCommands);
    setSavingSelection(false);
    if (!result.error) setDirty(false);
  };

  const toggleSaved = (id: string) => {
    setSelectedSavedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
    setDirty(true);
  };

  return (
    <Screen>
      <ScreenHeader eyebrow="ONLINE NIGHT" title={lang === "ar" ? "جهّز أحكامك" : "Prepare your commands"} />

      <Panel className="mt-6 space-y-3 border-primary/30">
        <div className="flex items-center gap-3">
          {session.partnerAvatarUrl ? (
            <img src={session.partnerAvatarUrl} alt="" className="size-11 rounded-full object-cover" />
          ) : (
            <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground"><UsersRound className="size-5" /></span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{session.partnerDisplayName || session.partnerPublicId}</p>
            <p className="text-xs text-muted-foreground">
              {lang === "ar"
                ? `أنت: ${prep?.myCount ?? 0} حكم ${prep?.myReady ? "• جاهز" : "• لسه"} — الطرف التاني: ${prep?.partnerCount ?? 0} ${prep?.partnerReady ? "• جاهز" : "• لسه"}`
                : `You: ${prep?.myCount ?? 0} ${prep?.myReady ? "• ready" : "• not ready"} — Partner: ${prep?.partnerCount ?? 0} ${prep?.partnerReady ? "• ready" : "• not ready"}`}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>{lang === "ar" ? "أنت بس اللي شايف نصوص أحكامك في مرحلة التجهيز. الطرف التاني بيشوف العدد وحالة الجاهزية فقط." : "Only you can see your command text during preparation. Your partner sees count and readiness only."}</p>
        </div>
      </Panel>

      {prep?.bothReady ? (
        <Panel className="mt-4 flex items-start gap-3 border-primary/40">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
          <div>
            <p className="text-sm font-bold">{lang === "ar" ? "الأحكام جاهزة من الطرفين" : "Both command sets are ready"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{lang === "ar" ? "الخطوة التالية هتكون حدود واختيارات السهرة قبل اختيار اللعبة." : "Next comes boundaries and night preferences before choosing a game."}</p>
          </div>
        </Panel>
      ) : null}

      <section className="mt-7">
        <SectionTitle>{lang === "ar" ? "أحكام محفوظة في حسابك" : "Saved to your account"}</SectionTitle>
        {activeLibrary.length === 0 ? (
          <Panel className="text-sm text-muted-foreground">{lang === "ar" ? "مفيش أحكام محفوظة لسه. تقدر تضيف حكم تحت وتحفظه لحسابك." : "No saved commands yet. Add one below and save it to your account."}</Panel>
        ) : (
          <div className="grid gap-3">
            {activeLibrary.map((card) => {
              const selected = selectedSavedIds.includes(card.id);
              return (
                <Panel key={card.id} className="space-y-3 p-4">
                  <button type="button" className="flex w-full items-start gap-3 text-start" onClick={() => toggleSaved(card.id)}>
                    <Checkbox checked={selected} className="mt-0.5" aria-label={lang === "ar" ? "اختيار الحكم" : "Select command"} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-relaxed">{card.text}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{intensityLabel(card.intensity, lang)}</p>
                    </div>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <AhButton variant="outline" size="sm" block onClick={() => { setEditing(card); setEditText(card.text); setEditIntensity(card.intensity); }}>
                      <Edit3 className="size-4" />{lang === "ar" ? "تعديل" : "Edit"}
                    </AhButton>
                    <AhButton
                      variant="outline"
                      size="sm"
                      block
                      disabled={libraryActionId === card.id}
                      onClick={async () => {
                        setLibraryActionId(card.id);
                        await deleteLibraryCard(card.id);
                        setLibraryActionId(null);
                      }}
                    >
                      <Trash2 className="size-4" />{lang === "ar" ? "حذف من حسابي" : "Delete"}
                    </AhButton>
                  </div>
                </Panel>
              );
            })}
          </div>
        )}
      </section>

      {editing ? (
        <section className="mt-6">
          <SectionTitle>{lang === "ar" ? "تعديل الحكم المحفوظ" : "Edit saved command"}</SectionTitle>
          <Panel className="space-y-3">
            <Textarea value={editText} maxLength={240} onChange={(event) => setEditText(event.target.value)} className="min-h-24 rounded-xl" />
            <IntensityPicker value={editIntensity} onChange={setEditIntensity} lang={lang} />
            <div className="grid grid-cols-2 gap-2">
              <AhButton variant="outline" block onClick={() => setEditing(null)}>{lang === "ar" ? "إلغاء" : "Cancel"}</AhButton>
              <AhButton block disabled={!editText.trim()} onClick={async () => {
                const result = await saveLibraryCard({ id: editing.id, text: editText, intensity: editIntensity });
                if (!result.error) setEditing(null);
              }}><Save className="size-4" />{lang === "ar" ? "حفظ التعديل" : "Save edit"}</AhButton>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">{lang === "ar" ? "تعديل المكتبة لا يغيّر نسخة الحكم الموجودة في السهرة الحالية إلا بعد ما تضغط «حفظ اختيارات السهرة»." : "Editing the library does not change the current-night snapshot until you save the night selection."}</p>
          </Panel>
        </section>
      ) : null}

      <section className="mt-7">
        <SectionTitle>{lang === "ar" ? "أضف حكم للسهرة" : "Add a command for tonight"}</SectionTitle>
        <Panel className="space-y-4">
          <Textarea
            value={newText}
            maxLength={240}
            onChange={(event) => setNewText(event.target.value)}
            placeholder={lang === "ar" ? "اكتب الحكم بطريقتك…" : "Write your command…"}
            className="min-h-28 rounded-xl"
          />
          <div className="flex justify-between text-[11px] text-muted-foreground"><span>{lang === "ar" ? "حتى 240 حرف" : "Up to 240 characters"}</span><span>{newText.length}/240</span></div>
          <IntensityPicker value={newIntensity} onChange={setNewIntensity} lang={lang} />
          <label className="flex items-start gap-3 rounded-xl border border-border p-3 text-sm">
            <Checkbox checked={newSave} onCheckedChange={(value) => setNewSave(value === true)} className="mt-0.5" />
            <span>{lang === "ar" ? "احفظ الحكم في حسابي عشان أستخدمه في سهرات تانية" : "Save this command to my account for future nights"}</span>
          </label>
          <AhButton variant="outline" block disabled={!newText.trim() || totalDraft >= 20} onClick={addCustom}>
            <Plus className="size-4" />{lang === "ar" ? "أضف لاختيارات الليلة" : "Add to tonight"}
          </AhButton>
        </Panel>
      </section>

      {customCommands.length > 0 ? (
        <section className="mt-6">
          <SectionTitle>{lang === "ar" ? "أحكام جديدة لهذه الليلة" : "New commands for tonight"}</SectionTitle>
          <div className="grid gap-3">
            {customCommands.map((command, index) => (
              <Panel key={`${command.text}-${index}`} className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-relaxed">{command.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{intensityLabel(command.intensity, lang)}{command.save ? (lang === "ar" ? " • هيتحفظ في حسابك" : " • will be saved") : ""}</p>
                </div>
                <button type="button" className="flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground" onClick={() => { setCustomCommands((current) => current.filter((_, itemIndex) => itemIndex !== index)); setDirty(true); }} aria-label={lang === "ar" ? "حذف" : "Remove"}><Trash2 className="size-4" /></button>
              </Panel>
            ))}
          </div>
        </section>
      ) : null}

      <Panel className="mt-7 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold">{lang === "ar" ? "اختيارات الليلة" : "Tonight's selection"}</p>
            <p className="text-xs text-muted-foreground">{lang === "ar" ? `${totalDraft} من 20 حكم` : `${totalDraft} of 20 commands`}</p>
          </div>
          {dirty ? <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold text-accent-foreground">{lang === "ar" ? "في تعديلات" : "Unsaved"}</span> : <Check className="size-5 text-primary" />}
        </div>
        <AhButton block disabled={savingSelection || totalDraft > 20} onClick={() => void saveDraft()}>
          <Save className="size-4" />{savingSelection ? (lang === "ar" ? "جاري الحفظ…" : "Saving…") : lang === "ar" ? "حفظ اختيارات السهرة" : "Save night selection"}
        </AhButton>
        <AhButton
          block
          variant={prep?.myReady ? "outline" : "gold"}
          disabled={readyAction || dirty || (prep?.myCount ?? 0) < 1}
          onClick={async () => {
            setReadyAction(true);
            await setReady(!prep?.myReady);
            setReadyAction(false);
          }}
        >
          <CheckCircle2 className="size-4" />
          {prep?.myReady ? (lang === "ar" ? "أنا مش جاهز لسه" : "Mark not ready") : lang === "ar" ? "أحكامي جاهزة" : "My commands are ready"}
        </AhButton>
        {error ? <p className="text-xs text-destructive">{error}</p> : null}
      </Panel>

      <div className="mt-6 text-center">
        <Link to="/friends" className="text-sm font-semibold text-primary">{lang === "ar" ? "العودة للأصدقاء والليلة" : "Back to friends and night"}</Link>
      </div>
    </Screen>
  );
}

function IntensityPicker({ value, onChange, lang }: { value: CommandIntensity; onChange: (value: CommandIntensity) => void; lang: "ar" | "en" }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {INTENSITIES.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={`rounded-xl border px-2 py-2.5 text-xs font-semibold ${value === item.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-foreground"}`}
        >
          {lang === "ar" ? item.ar : item.en}
        </button>
      ))}
    </div>
  );
}

function intensityLabel(value: CommandIntensity, lang: "ar" | "en") {
  const item = INTENSITIES.find((entry) => entry.value === value);
  if (!item) return value;
  return lang === "ar" ? item.ar : item.en;
}
