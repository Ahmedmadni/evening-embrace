import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Heart, UsersRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { AhButton, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { useAuth } from "@/lib/auth/auth";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";
import { clearLocalCoupleProfile, saveLocalCoupleProfile } from "@/lib/game/localCoupleProfile";
import { HUSBAND_AVATARS, WIFE_AVATARS } from "@/lib/game/constants";
import type { PlayerColor } from "@/lib/game/types";

export const Route = createFileRoute("/setup")({
  head: () => ({
    meta: [
      { title: "اللعب على نفس الجهاز — AFTER HOURS" },
      { name: "description", content: "جهّز الضيف اللي هيلعب معاك على نفس الجهاز." },
      { property: "og:title", content: "اللعب على نفس الجهاز — AFTER HOURS" },
      {
        property: "og:description",
        content: "اختر اسم ولون وأيقونة الضيف قبل ما تبدأوا اللعب على جهاز واحد.",
      },
    ],
  }),
  component: SetupPage,
});

interface PersonaDraft {
  icon: string;
  color: PlayerColor;
}

interface GuestDraft extends PersonaDraft {
  name: string;
}

function SetupPage() {
  const { state, saveCouple, startSession, hydrated, persistenceMode } = useStore();
  const { user, profile, loading: authLoading } = useAuth();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [rememberNames, setRememberNames] = useState(true);

  // Saved players come back with their previous name, icon and colour so a
  // returning couple does not have to set themselves up again.
  const [me, setMe] = useState<GuestDraft>({
    name: state.players?.player1.name ?? "",
    icon: state.players?.player1.emoji.startsWith("/assets/avatars/husband-")
      ? state.players.player1.emoji
      : HUSBAND_AVATARS[0]!,
    color: "plum",
  });
  const [guest, setGuest] = useState<GuestDraft>({
    name: state.players?.player2.name ?? "",
    icon: state.players?.player2.emoji.startsWith("/assets/avatars/wife-")
      ? state.players.player2.emoji
      : WIFE_AVATARS[0]!,
    color: "wine",
  });

  const ephemeral = persistenceMode === "ephemeral";

  if (!hydrated || (!ephemeral && authLoading)) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!user && !ephemeral) {
    return (
      <Screen>
        <div className="pt-16">
          <h1 className="sr-only">اللعب على نفس الجهاز — AFTER HOURS</h1>
          <EmptyState
            emoji="LockKeyhole"
            title={lang === "ar" ? "سجّل دخولك الأول" : "Sign in first"}
            body={
              lang === "ar"
                ? "اللعب المحلي الجديد بيستخدم اسم حسابك كلاعب أساسي."
                : "New local play uses your account identity as player one."
            }
            action={
              <Link to="/" className="text-sm font-semibold text-primary">
                {lang === "ar" ? "العودة للرئيسية" : "Back home"}
              </Link>
            }
          />
        </div>
      </Screen>
    );
  }

  const metadataName = user?.user_metadata?.["full_name"];
  const accountName = ephemeral
    ? me.name.trim()
    : profile?.display_name ||
      (typeof metadataName === "string" ? metadataName : null) ||
      user?.email?.split("@")[0] ||
      (lang === "ar" ? "أنا" : "Me");

  const valid = accountName.length > 0 && guest.name.trim().length > 0;

  return (
    <Screen className="max-w-5xl">
      <div className="space-y-6">
        <header className="animate-rise grid gap-4 rounded-3xl border border-border bg-surface p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:p-6">
          <span className="grid size-14 place-items-center rounded-2xl bg-accent text-accent-foreground">
            <UsersRound className="size-7" aria-hidden />
          </span>
          <div>
            <p className="text-label tracking-[0.12em] text-accent">AFTER HOURS</p>
            <h1 className="mt-1 text-h1 text-foreground">
              {lang === "ar" ? "مين معاك على نفس الجهاز؟" : "Who is with you on this device?"}
            </h1>
            <p className="mt-2 text-body text-muted-foreground">
              {ephemeral
                ? lang === "ar"
                  ? "اكتبوا الاسمين واختاروا صورة Sticker منفصلة لكل طرف."
                  : "Enter both names and choose a separate sticker portrait for each person."
                : lang === "ar"
                  ? "اسمك جاي من حسابك. اختار صورتك، وبعدها أضف الشخص اللي هيلعب معاك."
                  : "Your name comes from your account. Pick your portrait, then add your guest."}
            </p>
          </div>
        </header>

        <div className="grid gap-4 md:grid-cols-2 md:items-start">
          {ephemeral ? (
            <GuestPlayerForm
              value={me}
              onChange={setMe}
              avatarChoices={HUSBAND_AVATARS}
              roleLabel={lang === "ar" ? "الزوج · الأزرق الملكي" : "Husband · royal blue"}
              nameLabel={lang === "ar" ? "اسم الزوج" : "Husband name"}
            />
          ) : (
            <AccountPlayerCard
              name={accountName}
              value={me}
              onChange={(next) => setMe({ ...me, ...next })}
            />
          )}

          <GuestPlayerForm
            value={guest}
            onChange={setGuest}
            avatarChoices={WIFE_AVATARS}
            roleLabel={ephemeral ? (lang === "ar" ? "الزوجة · النبيتي" : "Wife · burgundy") : undefined}
            nameLabel={ephemeral ? (lang === "ar" ? "اسم الزوجة" : "Wife name") : undefined}
          />
        </div>

        {ephemeral ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4">
            <Checkbox
              checked={rememberNames}
              onCheckedChange={(checked) => setRememberNames(checked === true)}
              aria-label={lang === "ar" ? "تذكر اسمي الزوجين على هذا الجهاز" : "Remember couple names on this device"}
            />
            <span>
              <span className="block text-sm font-bold">
                {lang === "ar" ? "تذكّر الاسمين" : "Remember both names"}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "يُحفظ الاسمان والصورتان الرمزيتان فقط. لا تُحفظ اختيارات التراضي أو تاريخ اللعب."
                  : "Only names, icons and colors are saved. Consent choices and play history stay temporary."}
              </span>
            </span>
          </label>
        ) : null}

        {!valid ? (
          <p role="status" className="text-center text-xs text-muted-foreground">
            {lang === "ar" ? "لسه ناقص اسم: اكتبوا الاسمين عشان يبدأ اللعب." : "A name is still missing: enter both names to start."}
          </p>
        ) : null}

        {valid ? (
          <div className="animate-rise flex items-center justify-center gap-2 rounded-xl border border-border bg-surface py-3 text-h3 text-foreground">
            <span>{accountName}</span>
            <Heart className="size-4 text-accent" fill="currentColor" strokeWidth={0} />
            <span>{guest.name.trim()}</span>
          </div>
        ) : null}

        <AhButton
          block
          disabled={!valid}
          onClick={() => {
            const player1 = { name: accountName, emoji: iconEmoji(me.icon), color: "plum" as const };
            const player2 = { name: guest.name.trim(), emoji: iconEmoji(guest.icon), color: "wine" as const };
            saveCouple(player1, player2);
            if (ephemeral) {
              if (rememberNames) saveLocalCoupleProfile(player1, player2);
              else clearLocalCoupleProfile();
            }
            startSession();
            navigate({ to: "/night" });
          }}
        >
          {lang === "ar" ? "احفظ وابدأ اللعب" : "Save and start playing"}
        </AhButton>
      </div>
    </Screen>
  );
}

function AccountPlayerCard({
  name,
  value,
  onChange,
}: {
  name: string;
  value: PersonaDraft;
  onChange: (draft: PersonaDraft) => void;
}) {
  const { lang } = useI18n();
  return (
    <section className="surface-card animate-rise space-y-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <img src={value.icon} alt="" className="size-16 rounded-2xl object-cover" />
        <div className="min-w-0">
          <p className="text-label text-muted-foreground">{lang === "ar" ? "أنت" : "You"}</p>
          <p className="truncate text-h3">{name}</p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar" ? "الاسم من حساب Google" : "Name from your Google account"}
          </p>
        </div>
      </div>
      <PersonaControls value={value} choices={HUSBAND_AVATARS} onChange={onChange} />
    </section>
  );
}

function GuestPlayerForm({
  value,
  onChange,
  avatarChoices,
  roleLabel,
  nameLabel,
}: {
  value: GuestDraft;
  onChange: (draft: GuestDraft) => void;
  avatarChoices: readonly string[];
  roleLabel?: string | undefined;
  nameLabel?: string | undefined;
}) {
  const { t, lang } = useI18n();
  return (
    <section className="surface-card animate-rise space-y-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <img src={value.icon} alt="" className="size-16 rounded-2xl object-cover" />
        <div>
          <p className="text-label text-muted-foreground">
            {roleLabel ?? (lang === "ar" ? "الضيف" : "Guest")}
          </p>
          <p className="text-h3 text-foreground">
            {value.name || (lang === "ar" ? "اكتب الاسم" : t("name_placeholder"))}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-label text-muted-foreground">
          {nameLabel ?? (lang === "ar" ? "اسم الضيف" : "Guest name")}
        </label>
        <Input
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          placeholder={lang === "ar" ? "اكتب الاسم" : t("name_placeholder")}
          className="h-12 rounded-xl border-input bg-background text-base"
        />
      </div>

      <PersonaControls value={value} choices={avatarChoices} onChange={(next) => onChange({ ...value, ...next })} />
    </section>
  );
}

function PersonaControls({
  value,
  onChange,
  choices,
}: {
  value: PersonaDraft;
  onChange: (draft: PersonaDraft) => void;
  choices: readonly string[];
}) {
  const { t, lang } = useI18n();

  return (
    <>
      <div className="space-y-1.5">
        <p className="text-label text-muted-foreground">{lang === "ar" ? "اختار صورتك" : t("avatar_label")}</p>
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-6 md:grid-cols-3">
          {choices.map((src, index) => (
            <button
              key={src}
              type="button"
              aria-pressed={value.icon === src}
              aria-label={lang === "ar" ? `اختيار الصورة ${index + 1}` : `Choose portrait ${index + 1}`}
              onClick={() => onChange({ ...value, icon: src })}
              className={`relative aspect-square overflow-hidden rounded-2xl border-2 bg-[#fbf5e9] p-0.5 outline-none transition ${value.icon === src ? "border-primary ring-2 ring-primary/25" : "border-border hover:border-primary/45"}`}
            >
              <img src={src} alt="" className="size-full rounded-[0.85rem] object-cover" draggable={false} />
              {value.icon === src ? (
                <span className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-4" strokeWidth={3} />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>


    </>
  );
}

function iconEmoji(icon: string): string {
  return icon;
}
