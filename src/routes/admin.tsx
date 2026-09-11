import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, ImagePlus, Pencil, Plus, RefreshCw, Save, ShieldCheck, Trash2, X } from "lucide-react";
import { AhButton, Panel, Screen, ScreenHeader, SectionTitle } from "@/components/afterhours/base";
import { useAuth } from "@/lib/auth/auth";
import {
  CONTENT_ADMIN_EMAIL,
  checkContentAdmin,
  listManagedContent,
  removeManagedContent,
  saveManagedContent,
  uploadManagedImage,
  type ManagedContentDraft,
  type ManagedContentItem,
  type ManagedContentKind,
} from "@/lib/admin/contentAdmin";
import { applyManagedContent } from "@/lib/admin/managedContentRuntime";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "إدارة المحتوى — AFTER HOURS" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

const KIND_LABELS: Record<ManagedContentKind, string> = {
  question: "سؤال",
  rule: "حكم / تحدي",
  reward: "مكافأة",
  image: "صورة لعبة",
};

const GAME_OPTIONS = [
  ["global", "كل الألعاب"],
  ["know_me", "تعرفني بجد؟"],
  ["truth", "الصراحة"],
  ["dare", "ورّيني جرأتك"],
  ["lucky", "لفة وحكم"],
  ["couple_board", "لودو الحب"],
  ["position_cards", "كروت القرب"],
  ["secret_sequence", "خطتنا السرية"],
  ["midnight_draft", "اختار وخبّي"],
  ["intimacy_sync", "إحنا شبه بعض؟"],
  ["secret_auction", "مين هيدفع أكتر؟"],
  ["the_deal", "نتفق ولا نبدّل؟"],
  ["chain_reaction", "كمّل ولا أوقف؟"],
  ["midnight_memory", "فاكر ولا لأ؟"],
  ["double_or_nothing", "يا تكسب يا تخسر"],
  ["crossroads", "هتختار إيه؟"],
  ["the_vault", "افتح الخزنة"],
  ["midnight_heist", "المهمة السرية"],
] as const;

const emptyDraft = (): ManagedContentDraft => ({
  kind: "question",
  game_id: "know_me",
  title_ar: null,
  title_en: null,
  body_ar: null,
  body_en: null,
  intensity: 1,
  enabled: true,
  sort_order: 0,
  metadata: {},
  image_url: null,
  storage_path: null,
});

function inputClass() {
  return "min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
}

function itemTitle(item: ManagedContentItem) {
  return item.title_ar || item.body_ar || item.title_en || item.body_en || "بدون عنوان";
}

function AdminPage() {
  const { loading: authLoading, user, signInWithGoogle } = useAuth();
  const [checking, setChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [items, setItems] = useState<ManagedContentItem[]>([]);
  const [filter, setFilter] = useState<ManagedContentKind | "all">("all");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState<ManagedContentDraft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const next = await listManagedContent({ includeDisabled: true });
    setItems(next);
    applyManagedContent(next);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setAuthorized(false);
      setChecking(false);
      return;
    }
    let active = true;
    setChecking(true);
    void checkContentAdmin()
      .then(async (allowed) => {
        if (!active) return;
        setAuthorized(allowed);
        if (allowed) await reload();
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAuthorized(false);
        setMessage(error instanceof Error ? error.message : "تعذر فتح لوحة الإدارة.");
      })
      .finally(() => active && setChecking(false));
    return () => {
      active = false;
    };
  }, [authLoading, user, reload]);

  const visibleItems = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("ar");
    return items.filter((item) => {
      if (filter !== "all" && item.kind !== filter) return false;
      if (!needle) return true;
      return [item.title_ar, item.title_en, item.body_ar, item.body_en, item.game_id]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase("ar").includes(needle));
    });
  }, [filter, items, search]);

  const counts = useMemo(
    () => Object.fromEntries(
      (Object.keys(KIND_LABELS) as ManagedContentKind[]).map((kind) => [kind, items.filter((item) => item.kind === kind).length]),
    ) as Record<ManagedContentKind, number>,
    [items],
  );

  const resetForm = () => {
    setDraft(emptyDraft());
    setEditingId(undefined);
    setMessage(null);
  };

  const editItem = (item: ManagedContentItem) => {
    setEditingId(item.id);
    setDraft({
      kind: item.kind,
      game_id: item.game_id,
      title_ar: item.title_ar,
      title_en: item.title_en,
      body_ar: item.body_ar,
      body_en: item.body_en,
      image_url: item.image_url,
      storage_path: item.storage_path,
      intensity: item.intensity,
      enabled: item.enabled,
      sort_order: item.sort_order,
      metadata: item.metadata || {},
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = async () => {
    const hasText = Boolean(draft.title_ar?.trim() || draft.body_ar?.trim());
    if (draft.kind === "image" ? !draft.image_url : !hasText) {
      setMessage(draft.kind === "image" ? "ارفع صورة أولًا." : "اكتب النص العربي على الأقل.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await saveManagedContent(draft, editingId);
      await reload();
      resetForm();
      setMessage(editingId ? "تم حفظ التعديل." : "تمت إضافة المحتوى.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذر الحفظ.");
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || checking) {
    return <Screen className="flex items-center justify-center"><p className="text-sm text-muted-foreground">جاري التحقق الآمن من الصلاحية…</p></Screen>;
  }

  if (!user) {
    return (
      <Screen className="max-w-xl">
        <ScreenHeader eyebrow="ADMIN" title="إدارة محتوى الألعاب" subtitle="سجّل الدخول بحساب الأدمن المعتمد." />
        <Panel className="mt-6 space-y-4 text-center">
          <ShieldCheck className="mx-auto size-10 text-primary" />
          <AhButton block onClick={() => void signInWithGoogle()}>تسجيل الدخول بجوجل</AhButton>
          <Link to="/" className="block text-sm font-semibold text-muted-foreground">العودة للرئيسية</Link>
        </Panel>
      </Screen>
    );
  }

  if (!authorized) {
    return (
      <Screen className="max-w-xl">
        <ScreenHeader eyebrow="ADMIN" title="غير مصرح" subtitle="هذه اللوحة متاحة لحساب الإدارة فقط." />
        <Panel className="mt-6 space-y-3">
          <p className="text-sm text-muted-foreground">الحساب الحالي: {user.email || "غير معروف"}</p>
          {message ? <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{message}</p> : null}
          <Link to="/profile" className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-border font-bold">العودة للملف</Link>
        </Panel>
      </Screen>
    );
  }

  return (
    <Screen className="max-w-7xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <ScreenHeader eyebrow="ADMIN" title="إدارة محتوى الألعاب" subtitle={`صلاحية مؤكدة: ${CONTENT_ADMIN_EMAIL}`} />
        <Link to="/profile" className="press inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 text-sm font-bold">
          <ArrowRight className="size-4" /> رجوع
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(Object.keys(KIND_LABELS) as ManagedContentKind[]).map((kind) => (
          <Panel key={kind} className="p-4"><p className="text-xs text-muted-foreground">{KIND_LABELS[kind]}</p><p className="mt-1 text-2xl font-bold">{counts[kind]}</p></Panel>
        ))}
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(320px,0.8fr)_minmax(480px,1.5fr)]">
        <Panel className="space-y-4 lg:sticky lg:top-6">
          <SectionTitle action={editingId ? <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs font-bold text-primary"><X className="size-3" />إلغاء</button> : undefined}>
            {editingId ? "تعديل المحتوى" : "إضافة محتوى"}
          </SectionTitle>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-bold">النوع
              <select value={draft.kind} onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as ManagedContentKind }))} className={inputClass()}>
                {(Object.keys(KIND_LABELS) as ManagedContentKind[]).map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs font-bold">اللعبة
              <select value={draft.game_id} onChange={(event) => setDraft((current) => ({ ...current, game_id: event.target.value }))} className={inputClass()}>
                {GAME_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          {draft.kind !== "image" ? (
            <>
              <label className="block space-y-1 text-xs font-bold">العنوان العربي
                <input value={draft.title_ar || ""} onChange={(event) => setDraft((current) => ({ ...current, title_ar: event.target.value }))} maxLength={120} className={inputClass()} placeholder={draft.kind === "question" ? "اختياري؛ السؤال يُكتب بالأسفل" : "اسم مختصر"} />
              </label>
              <label className="block space-y-1 text-xs font-bold">النص العربي
                <textarea value={draft.body_ar || ""} onChange={(event) => setDraft((current) => ({ ...current, body_ar: event.target.value }))} maxLength={500} rows={4} className={`${inputClass()} py-3`} placeholder="السؤال أو الحكم أو تفاصيل المكافأة" />
              </label>
              <details className="rounded-xl border border-border p-3">
                <summary className="cursor-pointer text-xs font-bold">النسخة الإنجليزية (اختيارية)</summary>
                <div className="mt-3 space-y-3" dir="ltr">
                  <input value={draft.title_en || ""} onChange={(event) => setDraft((current) => ({ ...current, title_en: event.target.value }))} maxLength={120} className={inputClass()} placeholder="English title" />
                  <textarea value={draft.body_en || ""} onChange={(event) => setDraft((current) => ({ ...current, body_en: event.target.value }))} maxLength={500} rows={3} className={`${inputClass()} py-3`} placeholder="English content" />
                </div>
              </details>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-bold">مستوى الجرأة
                  <select value={draft.intensity} onChange={(event) => setDraft((current) => ({ ...current, intensity: Number(event.target.value) as 1 | 2 | 3 }))} className={inputClass()}>
                    <option value={1}>1 — رومانسي</option><option value={2}>2 — جريء</option><option value={3}>3 — خاص</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-bold">الترتيب
                  <input type="number" value={draft.sort_order} onChange={(event) => setDraft((current) => ({ ...current, sort_order: Number(event.target.value) || 0 }))} className={inputClass()} />
                </label>
              </div>
            </>
          ) : (
            <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-border p-5 text-center hover:border-primary">
              <ImagePlus className="mx-auto size-8 text-primary" />
              <span className="mt-2 block text-sm font-bold">اختيار صورة حتى 6 MB</span>
              <span className="block text-xs text-muted-foreground">JPG، PNG، WebP أو AVIF</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" disabled={busy} onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setBusy(true);
                setMessage("جاري رفع الصورة…");
                try {
                  const uploaded = await uploadManagedImage(file);
                  setDraft((current) => ({ ...current, image_url: uploaded.imageUrl, storage_path: uploaded.storagePath, title_ar: current.title_ar || `صورة ${current.game_id}` }));
                  setMessage("تم رفع الصورة. اضغط حفظ لاعتمادها.");
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : "تعذر رفع الصورة.");
                } finally {
                  setBusy(false);
                }
              }} />
              {draft.image_url ? <img src={draft.image_url} alt="معاينة" className="mt-4 aspect-video w-full rounded-xl object-cover" /> : null}
            </label>
          )}

          <label className="flex items-center justify-between rounded-xl bg-muted px-3 py-3 text-sm font-bold">
            ظاهر داخل الألعاب
            <input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft((current) => ({ ...current, enabled: event.target.checked }))} className="size-5 accent-primary" />
          </label>
          {message ? <p role="status" className="rounded-xl bg-muted p-3 text-sm">{message}</p> : null}
          <AhButton block disabled={busy} onClick={() => void submit()}>
            {editingId ? <Save className="size-4" /> : <Plus className="size-4" />}
            {busy ? "جاري التنفيذ…" : editingId ? "حفظ التعديل" : "إضافة"}
          </AhButton>
        </Panel>

        <section>
          <SectionTitle action={<button type="button" onClick={() => void reload()} className="inline-flex items-center gap-1 text-xs font-bold text-primary"><RefreshCw className="size-3" />تحديث</button>}>المحتوى الموجود</SectionTitle>
          <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_180px]">
            <input value={search} onChange={(event) => setSearch(event.target.value)} className={inputClass()} placeholder="ابحث في النص أو اللعبة…" />
            <select value={filter} onChange={(event) => setFilter(event.target.value as ManagedContentKind | "all")} className={inputClass()}>
              <option value="all">كل الأنواع</option>
              {(Object.keys(KIND_LABELS) as ManagedContentKind[]).map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}
            </select>
          </div>
          <div className="space-y-3">
            {visibleItems.length ? visibleItems.map((item) => (
              <Panel key={item.id} className="flex gap-3 p-4">
                {item.image_url ? <img src={item.image_url} alt="" className="size-20 shrink-0 rounded-xl object-cover" /> : null}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] font-bold text-primary">{KIND_LABELS[item.kind]}</span>
                    <span className="text-[11px] text-muted-foreground">{item.game_id} · مستوى {item.intensity}</span>
                    {!item.enabled ? <span className="rounded-full bg-muted px-2 py-1 text-[11px]">مخفي</span> : null}
                  </div>
                  <p className="mt-2 line-clamp-2 font-bold">{itemTitle(item)}</p>
                  {item.body_ar && item.body_ar !== itemTitle(item) ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.body_ar}</p> : null}
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button type="button" onClick={() => editItem(item)} className="press rounded-lg p-2 text-primary" aria-label="تعديل"><Pencil className="size-4" /></button>
                  <button type="button" onClick={async () => {
                    if (!window.confirm(`حذف «${itemTitle(item)}»؟`)) return;
                    setBusy(true);
                    try { await removeManagedContent(item); await reload(); setMessage("تم الحذف."); }
                    catch (error) { setMessage(error instanceof Error ? error.message : "تعذر الحذف."); }
                    finally { setBusy(false); }
                  }} className="press rounded-lg p-2 text-destructive" aria-label="حذف"><Trash2 className="size-4" /></button>
                </div>
              </Panel>
            )) : <Panel className="py-12 text-center text-sm text-muted-foreground">لا يوجد محتوى مطابق.</Panel>}
          </div>
        </section>
      </div>
    </Screen>
  );
}
