import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Images, ShieldCheck, X } from "lucide-react";
import { AhButton, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { activePositionIds, getPositionImageUrl } from "@/lib/game/positionDeck";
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

function PositionGallery() {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const ids = useMemo(() => activePositionIds(), []);

  return (
    <>
      <Screen>
        <ScreenHeader
          eyebrow="AFTER HOURS"
          title={lang === "ar" ? "معرض الوضعيات" : "Position gallery"}
          subtitle={
            lang === "ar"
              ? "تصفّحوا كل الصور بحرية. فتح صورة هنا لا يبدأ لعبة ولا يسجلها في تاريخ السحب."
              : "Browse every image freely. Opening one here does not start a game or consume a card."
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

        {ids.length ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {ids.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedId(id)}
                className="group overflow-hidden rounded-2xl border border-border bg-card text-start shadow-soft press active:press-active"
                aria-label={lang === "ar" ? `فتح الوضعية رقم ${id}` : `Open position ${id}`}
              >
                <img
                  src={getPositionImageUrl(id)}
                  alt={lang === "ar" ? `الوضعية رقم ${id}` : `Position ${id}`}
                  loading="lazy"
                  className="aspect-[4/5] w-full bg-muted object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                />
                <span className="flex items-center gap-2 px-3 py-2 text-xs font-bold">
                  <Images className="size-4 text-primary" aria-hidden />
                  {lang === "ar" ? `وضعية ${id}` : `Position ${id}`}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Panel className="mt-5 text-center text-sm text-muted-foreground">
            {lang === "ar" ? "لا توجد صور مفعّلة في المعرض حاليًا." : "No gallery images are enabled."}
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
          <img
            src={getPositionImageUrl(selectedId)}
            alt={lang === "ar" ? `الوضعية رقم ${selectedId}` : `Position ${selectedId}`}
            className="max-h-[86vh] max-w-full rounded-3xl bg-background object-contain shadow-elegant"
          />
        </div>
      ) : null}

      <BottomNavigation />
    </>
  );
}
