import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import * as Icons from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { IconTile } from "@/components/ui/icon-tile";
import { AhButton, EmptyState, Panel, Screen } from "@/components/afterhours/base";
import { useAuth } from "@/lib/auth/auth";
import { useI18n } from "@/lib/i18n";
import { useStore } from "@/lib/game/store";
import { clearLocalCoupleProfile, saveLocalCoupleProfile } from "@/lib/game/localCoupleProfile";
import { AVATAR_ICONS, PLAYER_COLORS, PLAYER_COLOR_CLASS } from "@/lib/game/constants";
import type { PlayerColor } from "@/lib/game/types";
import { cn } from "@/lib/utils";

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

const ICON_LABEL_AR: Record<string, string> = {
  Moon: "قمر", Sparkles: "لمعان", Heart: "قلب", Flame: "شعلة", Star: "نجمة",
  Gem: "جوهرة", Crown: "تاج", Wine: "كأس", Music: "موسيقى", Sun: "شمس",
};

const COLOR_LABEL_AR: Record<string, string> = {
  rose: "وردي", wine: "وردي غامق", champagne: "أزرق فاتح", plum: "أزرق", ember: "وردي فاقع",
};

interface PersonaDraft {
  icon: string;
  color: PlayerColor;
}

interface GuestDraft extends PersonaDraft {
  name: string;
}

function iconFor(name: string): Icons.LucideIcon {
  return (Icons as unknown as Record<string, Icons.LucideIcon>)[name] ?? Icons.Moon;
}

function SetupPage() {
  const { state, saveCouple, hydrated, persistenceMode } = useStore();
  const { user, profile, loading: authLoading } = useAuth();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [rememberNames, setRememberNames] = useState(true);

  // Saved players come back with their previous name, icon and colour so a
  // returning couple does not have to set themselves up again.
  const [me, setMe] = useState<GuestDraft>({
    name: state.players?.player1.name ?? "",
    icon: state.players?.player1.emoji ?? AVATAR_ICONS[0],
    color: state.players?.player1.color ?? "plum",
  });
  const [guest, setGuest] = useState<GuestDraft>({
    name: state.players?.player2.name ?? "",
    icon: state.players?.player2.emoji ?? AVATAR_ICONS[2],
    color: state.players?.player2.color ?? "rose",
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
    <Screen>
      <div className="space-y-6">
        <header className="animate-rise space-y-3">
          <p className="text-label tracking-[0.12em] text-accent">AFTER HOURS</p>
          <div className="flex items-center gap-2">
            <span className="h-1.5 flex-1 rounded-full bg-primary" />
            <span className="h-1.5 flex-1 rounded-full bg-muted" />
          </div>
          <h1 className="text-h1 text-foreground">
            {lang === "ar" ? "مين معاك على نفس الجهاز؟" : "Who is with you on this device?"}
          </h1>
          <p className="text-body text-muted-foreground">
            {ephemeral
              ? lang === "ar"
                ? "اكتبوا الاسمين مرة واحدة. يمكن حفظ الاسمين والأيقونتين محليًا فقط، أما اختيارات الليلة فتظل مؤقتة."
                : "Enter both names. Data stays only for this temporary session and is not saved."
              : lang === "ar"
                ? "اسمك جاي من حسابك. اكتب بس اسم الشخص اللي هيلعب معاك كضيف على الموبايل ده."
                : "Your name comes from your account. Add only the guest playing with you on this device."}
          </p>
        </header>

        {ephemeral ? (
          <GuestPlayerForm
            value={me}
            onChange={setMe}
            roleLabel={lang === "ar" ? "الزوج · الأزرق" : "Husband · blue"}
            nameLabel={lang === "ar" ? "اسم الزوج" : "Husband name"}
          />
        ) : (
          <AccountPlayerCard
            name={accountName}
            avatarUrl={profile?.avatar_url ?? null}
            value={me}
            onChange={(next) => setMe({ ...me, ...next })}
          />
        )}

        <GuestPlayerForm
          value={guest}
          onChange={setGuest}
          roleLabel={ephemeral ? (lang === "ar" ? "الزوجة · البينك" : "Wife · pink") : undefined}
          nameLabel={ephemeral ? (lang === "ar" ? "اسم الزوجة" : "Wife name") : undefined}
        />

        {ephemeral ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface p-4">
            <Checkbox
              checked={rememberNames}
              onCheckedChange={(checked) => setRememberNames(checked === true)}
              aria-label={lang === "ar" ? "تذكر اسمي الزوجين على هذا الجهاز" : "Remember couple names on this device"}
            />
            <span>
              <span className="block text-sm font-bold">
                {lang === "ar" ? "تذكّر الأسماء على هذا الجهاز" : "Remember names on this device"}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "يُحفظ الاسمان والأيقونتان واللونان فقط. لا تُحفظ اختيارات التراضي أو تاريخ اللعب."
                  : "Only names, icons and colors are saved. Consent choices and play history stay temporary."}
              </span>
            </span>
          </label>
        ) : null}

        {valid ? (
          <div className="animate-rise flex items-center justify-center gap-2 rounded-xl border border-border bg-surface py-3 text-h3 text-foreground">
            <span>{accountName}</span>
            <Icons.Heart className="size-4 text-accent" fill="currentColor" strokeWidth={0} />
            <span>{guest.name.trim()}</span>
          </div>
        ) : null}

        <AhButton
          block
          disabled={!valid}
          onClick={() => {
            const player1 = { name: accountName, emoji: iconEmoji(me.icon), color: me.color };
            const player2 = { name: guest.name.trim(), emoji: iconEmoji(guest.icon), color: guest.color };
            saveCouple(player1, player2);
            if (ephemeral) {
              if (rememberNames) saveLocalCoupleProfile(player1, player2);
              else clearLocalCoupleProfile();
            }
            navigate({ to: "/" });
          }}
        >
          {lang === "ar" ? "الذهاب للصفحة الرئيسية" : "Open home"}
        </AhButton>
      </div>
    </Screen>
  );
}

function AccountPlayerCard({
  name,
  avatarUrl,
  value,
  onChange,
}: {
  name: string;
  avatarUrl: string | null;
  value: PersonaDraft;
  onChange: (draft: PersonaDraft) => void;
}) {
  const { lang } = useI18n();
  const PreviewIcon = iconFor(value.icon);

  return (
    <section className="surface-card animate-rise space-y-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="size-12 rounded-full object-cover" />
        ) : (
          <span className="flex size-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <PreviewIcon className="size-6" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-label text-muted-foreground">{lang === "ar" ? "أنت" : "You"}</p>
          <p className="truncate text-h3">{name}</p>
          <p className="text-xs text-muted-foreground">
            {lang === "ar" ? "الاسم من حساب Google" : "Name from your Google account"}
          </p>
        </div>
      </div>
      <PersonaControls value={value} onChange={onChange} />
    </section>
  );
}

function GuestPlayerForm({
  value,
  onChange,
  roleLabel,
  nameLabel,
}: {
  value: GuestDraft;
  onChange: (draft: GuestDraft) => void;
  roleLabel?: string | undefined;
  nameLabel?: string | undefined;
}) {
  const { t, lang } = useI18n();
  const PreviewIcon = iconFor(value.icon);

  return (
    <section className="surface-card animate-rise space-y-4 rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <PreviewIcon className="size-6" strokeWidth={2} />
        </span>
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

      <PersonaControls value={value} onChange={(next) => onChange({ ...value, ...next })} />
    </section>
  );
}

function PersonaControls({
  value,
  onChange,
}: {
  value: PersonaDraft;
  onChange: (draft: PersonaDraft) => void;
}) {
  const { t, lang } = useI18n();

  return (
    <>
      <div className="space-y-1.5">
        <p className="text-label text-muted-foreground">{lang === "ar" ? "الرمز المحلي" : t("avatar_label")}</p>
        <div className="grid grid-cols-5 gap-2">
          {AVATAR_ICONS.map((name) => (
            <IconTile
              key={name}
              icon={iconFor(name)}
              selected={value.icon === name}
              onClick={() => onChange({ ...value, icon: name })}
              aria-label={lang === "ar" ? ICON_LABEL_AR[name] ?? "أيقونة" : name}
              className="p-2.5"
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-label text-muted-foreground">{lang === "ar" ? "اللون داخل الألعاب" : t("color_label")}</p>
        <div className="flex gap-3">
          {PLAYER_COLORS.map((color) => (
            <button
              key={color.key}
              type="button"
              aria-label={lang === "ar" ? COLOR_LABEL_AR[color.key] ?? "لون" : color.key}
              aria-pressed={value.color === color.key}
              onClick={() => onChange({ ...value, color: color.key })}
              className={cn(
                "press active:press-active relative flex size-10 items-center justify-center rounded-full border-2",
                PLAYER_COLOR_CLASS[color.key],
                value.color === color.key ? "border-foreground" : "border-transparent",
              )}
            >
              {value.color === color.key ? (
                <Icons.Check className="size-4 text-primary-foreground" strokeWidth={3} />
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
