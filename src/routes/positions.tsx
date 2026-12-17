import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Heart, Images, Search, ShieldCheck, Shuffle, X } from "lucide-react";
import { AhButton, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { activePositionIds, getPositionImageUrl } from "@/lib/game/positionDeck";
import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { SEXPOSITIONS_BY_ID, SEXPOSITIONS_LEVEL_AR, SEXPOSITIONS_TAG_AR } from "@/lib/game/sexPositionsClub";
import { POSE_CATALOG_BY_ID, SEEDFEEDER_BY_ID } from "@/lib/game/poseCatalog";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/positions")({
  head: () => ({
    meta: [
      { title: "معرض الوضعيات — AFTER HOURS" },
      { name: "description", content: "معرض بصري مستقل يعرض كل بطاقات الوضعيات المتاحة بدون بدء لعبة." },
    ],
  }),
  component: PositionGallery,
});

const FAVORITES_KEY = "after-hours:position-gallery-favorites:v1";

function loadFavorites(): Set<number> {
  try {
    const raw = localPlayStorage.getItem(FAVORITES_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((v): v is number => typeof v === "number"));
  } catch {
    return new Set();
  }
}

function PositionGallery() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [newOnly, setNewOnly] = useState(false);
  const [favorites, setFavorites] = useState<Set<number>>(() => loadFavorites());
  // Newest library first: ids 311+ (SexPositions.Club) lead the gallery so
  // freshly added positions are visible immediately instead of sitting
  // behind the original 310 local images.
  const ids = useMemo(() => {
    const all = activePositionIds();
    return [...all.filter((id) => (POSE_CATALOG_BY_ID.has(id) || SEEDFEEDER_BY_ID.has(id))), ...all.filter((id) => SEXPOSITIONS_BY_ID.has(id)), ...all.filter((id) => !SEXPOSITIONS_BY_ID.has(id) && !(POSE_CATALOG_BY_ID.has(id) || SEEDFEEDER_BY_ID.has(id)))];
  }, []);
  const newCount = useMemo(() => ids.filter((id) => SEXPOSITIONS_BY_ID.has(id)).length, [ids]);
  const catalogCount = useMemo(() => ids.filter((id) => (POSE_CATALOG_BY_ID.has(id) || SEEDFEEDER_BY_ID.has(id))).length, [ids]);
  const [catalogOnly, setCatalogOnly] = useState(false);

  const visibleIds = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ids.filter((id) => {
      if (favoritesOnly && !favorites.has(id)) return false;
      if (newOnly && !SEXPOSITIONS_BY_ID.has(id)) return false;
      if (catalogOnly && !(POSE_CATALOG_BY_ID.has(id) || SEEDFEEDER_BY_ID.has(id))) return false;
      if (!q) return true;
      const entry = SEXPOSITIONS_BY_ID.get(id) ?? (POSE_CATALOG_BY_ID.get(id) ?? SEEDFEEDER_BY_ID.get(id));
      return (
        String(id).includes(q) ||
        (entry?.titleEn.toLowerCase().includes(q) ?? false) ||
        (entry?.tags.some(
          (tag) =>
            tag.toLowerCase().includes(q) ||
            (SEXPOSITIONS_TAG_AR[tag]?.includes(q) ?? false),
        ) ?? false) ||
        (entry ? SEXPOSITIONS_LEVEL_AR[entry.level].includes(q) : false)
      );
    });
  }, [ids, query, favoritesOnly, favorites, newOnly, catalogOnly]);

  const toggleFavorite = useCallback((id: number) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localPlayStorage.setItem(FAVORITES_KEY, JSON.stringify([...next].sort((a, b) => a - b)));
      } catch {
        /* storage unavailable: favorites stay for this session only */
      }
      return next;
    });
  }, []);

  const openRandom = useCallback(() => {
    const pool = visibleIds.length ? visibleIds : ids;
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick !== undefined) setSelectedId(pick);
  }, [visibleIds, ids]);

  const step = useCallback(
    (delta: number) => {
      if (selectedId === null || !ids.length) return;
      const index = ids.indexOf(selectedId);
      const next = ids[(index + delta + ids.length) % ids.length];
      if (next !== undefined) setSelectedId(next);
    },
    [selectedId, ids],
  );

  useEffect(() => {
    if (selectedId === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedId(null);
      if (event.key === "ArrowLeft") step(lang === "ar" ? 1 : -1);
      if (event.key === "ArrowRight") step(lang === "ar" ? -1 : 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, step, lang]);

  return (
    <>
      <Screen>
        <ScreenHeader
          eyebrow="AFTER HOURS"
          title={lang === "ar" ? "معرض الوضعيات" : "Position gallery"}
          subtitle={
            lang === "ar"
              ? `تصفّحوا كل الصور بحرية (${ids.length} وضعية). فتح صورة هنا لا يبدأ لعبة ولا يسجلها في تاريخ السحب.`
              : `Browse every image freely (${ids.length} positions). Opening one here does not start a game or consume a card.`
          }
        />

        <Panel className="mt-5 flex items-start gap-3 border-primary/20 bg-primary/5">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "المعرض للاستكشاف فقط. أي تطبيق فعلي يحتاج موافقة جديدة وواضحة من الطرفين."
              : "The gallery is for browsing only. Any real-world action needs fresh, clear consent from both partners."}
          </p>
        </Panel>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <label className="flex min-w-44 flex-1 items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              
              placeholder={lang === "ar" ? "ابحث برقم أو اسم الوضعية…" : "Search by number or name…"}
              aria-label={lang === "ar" ? "ابحث برقم أو اسم الوضعية" : "Search by number or name"}
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query ? (
              <button type="button" onClick={() => setQuery("")} aria-label={lang === "ar" ? "مسح البحث" : "Clear search"}>
                <X className="size-4 text-muted-foreground" aria-hidden />
              </button>
            ) : null}
          </label>
          <button
            type="button"
            onClick={() => setNewOnly((v) => !v)}
            aria-pressed={newOnly}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold press ${
              newOnly ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
            }`}
          >
            {lang === "ar" ? `الجديدة (${newCount})` : `New (${newCount})`}
          </button>
          <button
            type="button"
            onClick={() => setCatalogOnly((v) => !v)}
            aria-pressed={catalogOnly}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold press ${
              catalogOnly ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
            }`}
          >
            {lang === "ar" ? `كتالوج الوضعيات (${catalogCount})` : `Pose catalog (${catalogCount})`}
          </button>
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            aria-pressed={favoritesOnly}
            className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm font-bold press ${
              favoritesOnly ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
            }`}
          >
            <Heart className={`size-4 ${favoritesOnly ? "fill-current" : ""}`} aria-hidden />
            {lang === "ar" ? `المفضلة (${favorites.size})` : `Favorites (${favorites.size})`}
          </button>
          <button
            type="button"
            onClick={openRandom}
            className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 text-sm font-bold press"
          >
            <Shuffle className="size-4" aria-hidden />
            {lang === "ar" ? "وضعية عشوائية" : "Random position"}
          </button>
        </div>

        <p className="mt-3 text-xs text-muted-foreground" role="status">
          {lang === "ar"
            ? `المعروض الآن: ${visibleIds.length} من ${ids.length}`
            : `Showing ${visibleIds.length} of ${ids.length}`}
        </p>

        {visibleIds.length ? (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {visibleIds.map((id) => (
              <div key={id} className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
                <button
                  type="button"
                  onClick={() => setSelectedId(id)}
                  className="group block w-full text-start press"
                  aria-label={lang === "ar" ? `فتح الوضعية رقم ${id}` : `Open position ${id}`}
                >
                  <img
                    src={getPositionImageUrl(id)}
                    alt={lang === "ar" ? `الوضعية رقم ${id}` : `Position ${id}`}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/5] w-full bg-muted object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="flex items-center gap-2 px-3 py-2 text-xs font-bold">
                    <Images className="size-4 shrink-0 text-primary" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate">
                        {(SEXPOSITIONS_BY_ID.get(id) ?? (POSE_CATALOG_BY_ID.get(id) ?? SEEDFEEDER_BY_ID.get(id)))
                          ? `${id} · ${(SEXPOSITIONS_BY_ID.get(id) ?? (POSE_CATALOG_BY_ID.get(id) ?? SEEDFEEDER_BY_ID.get(id)))?.titleEn}`
                          : lang === "ar" ? `وضعية ${id}` : `Position ${id}`}
                      </span>
                      <span className="block truncate text-[10px] font-semibold text-muted-foreground">
                        {(POSE_CATALOG_BY_ID.has(id) || SEEDFEEDER_BY_ID.has(id))
                          ? SEEDFEEDER_BY_ID.has(id) ? (lang === "ar" ? "المصدر: Seedfeeder · Wikimedia Commons" : "Source: Seedfeeder · Wikimedia Commons") : (lang === "ar" ? "المصدر: EthnicErotic/pose-catalog · CC BY 4.0" : "Source: EthnicErotic/pose-catalog · CC BY 4.0")
                          : SEXPOSITIONS_BY_ID.has(id)
                            ? lang === "ar" ? "المصدر: SexPositions.Club" : "Source: SexPositions.Club"
                            : lang === "ar" ? "المصدر: مكتبة البرنامج" : "Source: app library"}
                      </span>
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavorite(id)}
                  aria-pressed={favorites.has(id)}
                  aria-label={
                    favorites.has(id)
                      ? lang === "ar" ? `إزالة الوضعية ${id} من المفضلة` : `Remove position ${id} from favorites`
                      : lang === "ar" ? `إضافة الوضعية ${id} للمفضلة` : `Add position ${id} to favorites`
                  }
                  className="absolute end-2 top-2 grid size-10 place-items-center rounded-full bg-background/85 text-primary shadow-soft backdrop-blur press"
                >
                  <Heart className={`size-5 ${favorites.has(id) ? "fill-current" : ""}`} aria-hidden />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <Panel className="mt-5 text-center text-sm text-muted-foreground">
            {favoritesOnly && !favorites.size
              ? lang === "ar"
                ? "لا توجد مفضلة بعد. اضغطوا القلب على أي وضعية لحفظها هنا."
                : "No favorites yet. Tap the heart on any position to save it here."
              : lang === "ar"
                ? "لا توجد وضعيات مطابقة للبحث."
                : "No positions match your search."}
          </Panel>
        )}

        <AhButton className="mt-6" variant="outline" block onClick={() => navigate({ to: "/" })}>
          {lang === "ar" ? "العودة للرئيسية" : "Back home"}
        </AhButton>
      </Screen>

      {selectedId !== null ? (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-foreground/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={lang === "ar" ? `الوضعية رقم ${selectedId}` : `Position ${selectedId}`}
        >
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="absolute end-4 top-4 grid size-11 place-items-center rounded-full bg-background text-foreground"
            aria-label={lang === "ar" ? "إغلاق الصورة" : "Close image"}
          >
            <X className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => toggleFavorite(selectedId)}
            aria-pressed={favorites.has(selectedId)}
            aria-label={lang === "ar" ? "تبديل المفضلة" : "Toggle favorite"}
            className="absolute start-4 top-4 grid size-11 place-items-center rounded-full bg-background text-primary"
          >
            <Heart className={`size-5 ${favorites.has(selectedId) ? "fill-current" : ""}`} aria-hidden />
          </button>
          <figure className="grid max-h-full place-items-center gap-3">
            <img
              src={getPositionImageUrl(selectedId)}
              alt={lang === "ar" ? `الوضعية رقم ${selectedId}` : `Position ${selectedId}`}
              className="max-h-[76vh] max-w-full rounded-3xl bg-background object-contain shadow-elegant"
            />
            <figcaption className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => step(-1)}
                className="grid size-11 place-items-center rounded-full bg-background text-foreground"
                aria-label={lang === "ar" ? "الوضعية السابقة" : "Previous position"}
              >
                {lang === "ar" ? <ChevronRight className="size-5" aria-hidden /> : <ChevronLeft className="size-5" aria-hidden />}
              </button>
              <span className="rounded-full bg-background px-4 py-2 text-center text-sm font-bold text-foreground">
                {(SEXPOSITIONS_BY_ID.get(selectedId) ?? POSE_CATALOG_BY_ID.get(selectedId) ?? SEEDFEEDER_BY_ID.get(selectedId))
                  ? `${selectedId} · ${(SEXPOSITIONS_BY_ID.get(selectedId) ?? POSE_CATALOG_BY_ID.get(selectedId) ?? SEEDFEEDER_BY_ID.get(selectedId))?.titleEn} · ${
                      lang === "ar"
                        ? SEXPOSITIONS_LEVEL_AR[(SEXPOSITIONS_BY_ID.get(selectedId) ?? POSE_CATALOG_BY_ID.get(selectedId) ?? SEEDFEEDER_BY_ID.get(selectedId))?.level ?? "Safe"]
                        : (SEXPOSITIONS_BY_ID.get(selectedId) ?? POSE_CATALOG_BY_ID.get(selectedId) ?? SEEDFEEDER_BY_ID.get(selectedId))?.level
                    }`
                  : lang === "ar" ? `وضعية ${selectedId}` : `Position ${selectedId}`}
              </span>
              <button
                type="button"
                onClick={() => step(1)}
                className="grid size-11 place-items-center rounded-full bg-background text-foreground"
                aria-label={lang === "ar" ? "الوضعية التالية" : "Next position"}
              >
                {lang === "ar" ? <ChevronLeft className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
              </button>
            </figcaption>
            <p className="rounded-full bg-background/90 px-4 py-1.5 text-xs font-semibold text-foreground">
              {SEEDFEEDER_BY_ID.has(selectedId)
                ? lang === "ar" ? "المصدر: Seedfeeder · Wikimedia Commons" : "Source: Seedfeeder · Wikimedia Commons"
                : POSE_CATALOG_BY_ID.has(selectedId)
                  ? lang === "ar" ? "المصدر: EthnicErotic/pose-catalog · CC BY 4.0" : "Source: EthnicErotic/pose-catalog · CC BY 4.0"
                  : SEXPOSITIONS_BY_ID.has(selectedId)
                    ? lang === "ar" ? "المصدر: SexPositions.Club · بتصريح المالك" : "Source: SexPositions.Club · owner-licensed"
                    : lang === "ar" ? "المصدر: مكتبة البرنامج" : "Source: app library"}
            </p>
            {(SEXPOSITIONS_BY_ID.get(selectedId) ?? POSE_CATALOG_BY_ID.get(selectedId) ?? SEEDFEEDER_BY_ID.get(selectedId))?.tags.length ? (
              <p className="rounded-full bg-background/90 px-4 py-1.5 text-xs font-semibold text-foreground">
                {(SEXPOSITIONS_BY_ID.get(selectedId) ?? POSE_CATALOG_BY_ID.get(selectedId) ?? SEEDFEEDER_BY_ID.get(selectedId))
                  ?.tags.map((tag) => (lang === "ar" ? SEXPOSITIONS_TAG_AR[tag] ?? tag : tag))
                  .join(" · ")}
              </p>
            ) : null}
          </figure>
        </div>
      ) : null}

      <BottomNavigation />
    </>
  );
}
