import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Copy, LogOut, Moon, Pencil, Plus, ShieldCheck, Sun, Trash2, UsersRound } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  Panel,
  Screen,
  ScreenHeader,
  SectionTitle,
  SelectableCard,
} from "@/components/afterhours/base";
import { PlayerBadge } from "@/components/afterhours/game";
import { BottomNavigation } from "@/components/afterhours/nav";
import { Switch } from "@/components/ui/switch";
import { isCardApproved, useStore } from "@/lib/game/store";
import { useAuth } from "@/lib/auth/auth";
import { useI18n } from "@/lib/i18n";
import type { AppSettings } from "@/lib/game/types";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "الملف والإعدادات — AFTER HOURS" },
      { name: "description", content: "حسابك، الـ ID الشخصي وإعدادات AFTER HOURS." },
      { property: "og:title", content: "الملف والإعدادات — AFTER HOURS" },
      {
        property: "og:description",
        content: "إدارة حسابك، اللغة، الصوت والاهتزاز وإعدادات الخصوصية.",
      },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t, lang } = useI18n();
  const { state, updateSettings, resetAll } = useStore();
  const navigate = useNavigate();
  const { loading, user, profile, signOut, signInWithGoogle } = useAuth();
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const { players, settings } = state;

  const toggle = (key: keyof AppSettings) => (
    <Switch
      checked={Boolean(settings[key])}
      onCheckedChange={(v) => updateSettings({ [key]: v })}
      aria-label={t(key)}
    />
  );

  if (loading) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!user) {
    return (
      <>
        <Screen>
          <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "الملف والإعدادات" : "Profile & settings"} />
          <div className="space-y-4 pt-8">
            <Panel className="space-y-4">
              <p className="text-h3">{lang === "ar" ? "اللعب المحلي شغّال" : "Local play is active"}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "إعداد الزوجين والأحكام المحلية متاح من غير حساب. تسجيل الدخول اختياري للمزامنة والأصدقاء فقط."
                  : "Couple setup and local rules work without an account. Sign-in is optional for sync and friends."}
              </p>
              {players ? (
                <div className="flex items-center justify-between rounded-2xl bg-muted p-3">
                  <PlayerBadge player={players.player1} size="sm" />
                  <PlayerBadge player={players.player2} size="sm" />
                </div>
              ) : null}
              <AhButton block onClick={() => navigate({ to: "/setup" })}>
                <UsersRound className="size-4" />
                {lang === "ar" ? "إعداد الزوجين" : "Couple setup"}
              </AhButton>
            </Panel>
            <LocalRulesPanel />
            <Panel className="space-y-3">
              <p className="font-bold">{lang === "ar" ? "الحساب والمزامنة" : "Account & sync"}</p>
              <AhButton block variant="outline" disabled={signingIn} onClick={async () => {
                setSigningIn(true);
                await signInWithGoogle();
                setSigningIn(false);
              }}>
                {signingIn
                  ? lang === "ar" ? "جاري فتح تسجيل الدخول…" : "Opening sign-in…"
                  : lang === "ar" ? "تسجيل الدخول اختياريًا" : "Optional sign-in"}
              </AhButton>
            </Panel>
            <AppSettingsSections />
            <CreditsPanel />
          </div>
        </Screen>
        <BottomNavigation />
      </>
    );
  }

  return (
    <>
      <Screen>
        <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "حسابك وإعداداتك" : "Account & settings"} />

        <Panel className="mt-6 space-y-4">
          <div className="flex items-center gap-3">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="size-14 rounded-full object-cover" />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Moon className="size-6" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-bold">{profile?.display_name || user.email}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>

          <div className="rounded-xl bg-muted p-3">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              {lang === "ar" ? "الـ ID الشخصي" : "Personal ID"}
            </p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate font-mono text-sm font-bold tracking-wider" dir="ltr">
                {profile?.public_id ?? "—"}
              </code>
              <AhButton
                variant="outline"
                size="sm"
                disabled={!profile?.public_id}
                onClick={async () => {
                  if (!profile?.public_id) return;
                  await navigator.clipboard.writeText(profile.public_id);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                {copied ? (lang === "ar" ? "اتنسخ" : "Copied") : lang === "ar" ? "نسخ" : "Copy"}
              </AhButton>
            </div>
          </div>

          <Link
            to="/friends"
            className="press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-bold"
          >
            <UsersRound className="size-4" />
            {lang === "ar" ? "الأصدقاء وطلبات الصداقة" : "Friends & requests"}
          </Link>

          {user.email?.toLowerCase() === "elmadnim@gmail.com" ? (
            <Link
              to="/admin"
              className="press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/[0.06] px-4 text-sm font-bold text-primary"
            >
              <ShieldCheck className="size-4" />
              {lang === "ar" ? "إدارة محتوى الألعاب" : "Manage game content"}
            </Link>
          ) : null}

          <AhButton variant="outline" block onClick={() => void signOut()}>
            <LogOut className="size-4" />
            {t("auth_sign_out")}
          </AhButton>
        </Panel>

        {players ? (
          <Panel className="mt-6 space-y-4">
            <SectionTitle
              action={
                <Link to="/setup" className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  <Pencil className="size-3.5" />
                  {lang === "ar" ? "تغيير الضيف" : "Change guest"}
                </Link>
              }
            >
              {lang === "ar" ? "آخر إعداد للعب المحلي" : "Last local setup"}
            </SectionTitle>
            <div className="flex items-center justify-between">
              <PlayerBadge player={players.player1} size="md" />
              <PlayerBadge player={players.player2} size="md" />
            </div>
          </Panel>
        ) : null}

        <section className="mt-6">
          <SectionTitle>{t("language")}</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <SelectableCard selected={settings.language === "ar"} onClick={() => updateSettings({ language: "ar" })}>
              <span className="font-semibold">{t("arabic")}</span>
            </SelectableCard>
            <SelectableCard selected={settings.language === "en"} onClick={() => updateSettings({ language: "en" })}>
              <span className="font-semibold">{t("english")}</span>
            </SelectableCard>
          </div>
        </section>

        <section className="mt-6">
          <SectionTitle>{t("theme")}</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <SelectableCard selected={settings.theme === "light"} onClick={() => updateSettings({ theme: "light" })}>
              <span className="flex items-center gap-2 font-semibold">
                <Sun className="size-4" strokeWidth={2} />
                {t("theme_light")}
              </span>
            </SelectableCard>
            <SelectableCard selected={settings.theme === "dark"} onClick={() => updateSettings({ theme: "dark" })}>
              <span className="flex items-center gap-2 font-semibold">
                <Moon className="size-4" strokeWidth={2} />
                {t("theme_dark")}
              </span>
            </SelectableCard>
          </div>
        </section>

        <LocalRulesPanel />

        <section className="mt-6">
          <SectionTitle>{lang === "ar" ? "تفضيلات التطبيق" : "App preferences"}</SectionTitle>
          <Panel className="divide-y divide-border/60 p-0">
            {(["sound", "haptics", "animations", "hide_previews"] as const).map((key) => (
              <div key={key} className="flex items-center justify-between gap-4 px-4 py-3.5">
                <span className="text-sm font-medium">{t(key)}</span>
                {toggle(key)}
              </div>
            ))}
          </Panel>
        </section>

        <section className="mt-6">
          <SectionTitle>{t("privacy")}</SectionTitle>
          <Panel>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "حسابك له ID عام قصير للإضافة فقط. الـ UUID والإيميل مش بيظهروا للأصدقاء. اللعب المحلي محفوظ على الجهاز، واللعب الأونلاين يستخدم Cloud للجلسات والمزامنة. مفيش Feed عام ولا لوحات صدارة."
                : "Your account has a short public ID only for adding friends. Your UUID and email are not exposed to friends. Local play stays on-device; online play uses Cloud for sessions and sync. There is no public feed or leaderboard."}
            </p>
          </Panel>
        </section>

        <CreditsPanel />

        <div className="mt-8">
          <AhButton variant="danger" block onClick={() => setConfirmReset(true)}>
            {lang === "ar" ? "مسح بيانات اللعب المحلي" : "Reset local play data"}
          </AhButton>
        </div>
      </Screen>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={lang === "ar" ? "مسح بيانات اللعب المحلي؟" : t("reset_confirm")}
        body={
          lang === "ar"
            ? "ده يمسح إعدادات وجلسات اللعب الموجودة على الجهاز فقط. حسابك وأصدقاؤك على Cloud مش هيتحذفوا."
            : "This clears only on-device play settings and sessions. Your Cloud account and friends are not deleted."
        }
        confirmLabel={lang === "ar" ? "مسح البيانات المحلية" : t("reset_yes")}
        destructive
        onConfirm={() => {
          resetAll();
          navigate({ to: "/" });
        }}
      />

      <BottomNavigation />
    </>
  );
}


function LocalRulesPanel() {
  const { lang } = useI18n();
  const { state, upsertCard, deleteCard, toggleCardActive } = useStore();
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const customRules = state.deck.filter((card) => card.category === "private_rewards");

  const addRule = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    upsertCard({
      title: cleanTitle,
      short_description: detail.trim() || cleanTitle,
      category: "private_rewards",
      intensity: "after_hours",
      created_by: "player1",
      player1_status: "approved",
      player2_status: "approved",
      active: true,
    });
    setTitle("");
    setDetail("");
  };

  return (
    <section className="mt-6">
      <SectionTitle>{lang === "ar" ? "أحكامنا المخصصة" : "Our custom rules"}</SectionTitle>
      <Panel className="space-y-4">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "أضيفا أحكامكما الخاصة هنا. الحكم المفعّل يدخل تلقائيًا ضمن نتائج العجلة ومكافآت لعبة لودو، ولا يُنفّذ إلا بموافقتكما."
            : "Add your own rules here. Active rules automatically join wheel outcomes and Ludo rewards, and always require mutual consent."}
        </p>
        <div className="space-y-2">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={60}
            placeholder={lang === "ar" ? "اسم الحكم" : "Rule name"}
            className="min-h-12 w-full rounded-xl border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
          />
          <textarea
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
            maxLength={180}
            rows={3}
            placeholder={lang === "ar" ? "تفاصيل الحكم (اختياري)" : "Rule details (optional)"}
            className="w-full resize-none rounded-xl border border-border bg-surface p-3 text-sm outline-none focus:border-primary"
          />
          <AhButton block disabled={!title.trim()} onClick={addRule}>
            <Plus className="size-4" />
            {lang === "ar" ? "إضافة الحكم" : "Add rule"}
          </AhButton>
        </div>
        {customRules.length ? (
          <div className="space-y-2">
            {customRules.map((card) => (
              <div key={card.id} className="flex items-start gap-3 rounded-xl border border-border/70 p-3">
                <Switch
                  checked={card.active && isCardApproved(card)}
                  onCheckedChange={() => toggleCardActive(card.id)}
                  aria-label={lang === "ar" ? "تفعيل الحكم" : "Enable rule"}
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{card.title}</p>
                  {card.short_description ? <p className="mt-1 text-xs text-muted-foreground">{card.short_description}</p> : null}
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {card.active ? (lang === "ar" ? "متاح في الألعاب" : "Available in games") : (lang === "ar" ? "مخفي مؤقتًا" : "Temporarily hidden")}
                  </p>
                </div>
                <button type="button" onClick={() => deleteCard(card.id)} className="press rounded-lg p-2 text-destructive" aria-label={lang === "ar" ? "حذف الحكم" : "Delete rule"}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>
    </section>
  );
}

const CONTENT_CREDITS = [
  { name: "Couple Spark (Chrisbetheking/couple-stark)", licence: "MIT", url: "https://github.com/Chrisbetheking/couple-stark" },
  { name: "deep-talk-couples (davenport22)", licence: "MIT", url: "https://github.com/davenport22/deep-talk-couples" },
  { name: "SPICE (Hiberius/couples-card-game)", licence: "MIT", url: "https://github.com/Hiberius/couples-card-game" },
  { name: "Free Couple Games", licence: "CC BY 4.0", url: "https://freecouplegames.com" },
  { name: "busybar-table-talk-spicy (DeepShift-Dev)", licence: "MIT", url: "https://github.com/DeepShift-Dev/busybar-table-talk-spicy" },
  { name: "couplecards (qiaeru)", licence: "MIT", url: "https://github.com/qiaeru/couplecards" },
  { name: "questions-for-couples (dekadem)", licence: "CC0", url: "https://github.com/dekadem/questions-for-couples" },
  { name: "SexPositions.Club", licence: "Licensed by owner", url: "https://sexpositions.club" },
  { name: "closer (edriso)", licence: "MIT", url: "https://github.com/edriso/closer" },
  { name: "couple-communication-worksheets (djedie)", licence: "MIT", url: "https://github.com/djedie/couple-communication-worksheets" },
  { name: "EthnicErotic/pose-catalog", licence: "CC BY 4.0", url: "https://huggingface.co/datasets/EthnicErotic/pose-catalog" },
  { name: "Seedfeeder illustrations (Wikimedia Commons)", licence: "Public domain / CC0", url: "https://commons.wikimedia.org/wiki/Category:Seedfeeder" },
  { name: "cmejo/question-game", licence: "MIT", url: "https://github.com/cmejo/question-game" },
  { name: "PairClear couples kits & questionnaires", licence: "CC BY 4.0", url: "https://pairclear.com" },
  { name: "andynadal/date-game", licence: "Apache-2.0", url: "https://github.com/andynadal/date-game" },
  { name: "MrDDream/Pile-Poil", licence: "MIT", url: "https://github.com/MrDDream/Pile-Poil" },
  { name: "Neuracal/Ludo4Couples", licence: "MIT", url: "https://github.com/Neuracal/Ludo4Couples" },
  { name: "gaohan9802/intimacy-wheel", licence: "MIT", url: "https://github.com/gaohan9802/intimacy-wheel" },
  { name: "beatrizsaoliveira/TruthOrDare", licence: "MIT", url: "https://github.com/beatrizsaoliveira/TruthOrDare" },
  { name: "itsbrunodev/party-game-sentences", licence: "MIT", url: "https://github.com/itsbrunodev/party-game-sentences" },
] as const;

function CreditsPanel() {
  const { lang } = useI18n();
  return (
    <section className="mt-6">
      <SectionTitle>{lang === "ar" ? "مصادر المحتوى والتراخيص" : "Content sources & licences"}</SectionTitle>
      <Panel className="space-y-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "بعض بطاقات وأسئلة اللعبة مقتبسة ومترجمة ومكيّفة من مصادر مفتوحة مرخّصة، مع الحفاظ على إشعارات حقوق النشر والإسناد المطلوبة:"
            : "Some game cards and questions are adapted and translated from licensed open sources, keeping the required copyright notices and attribution:"}
        </p>
        <ul className="space-y-2">
          {CONTENT_CREDITS.map((credit) => (
            <li key={credit.url} className="flex items-center justify-between gap-3 text-sm">
              <a href={credit.url} target="_blank" rel="noreferrer" className="font-semibold text-primary underline-offset-4 hover:underline">
                {credit.name}
              </a>
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-bold" dir="ltr">
                {credit.licence}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </section>
  );
}

function AppSettingsSections() {
  const { t, lang } = useI18n();
  const { state, updateSettings, resetAll } = useStore();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);
  const { settings } = state;
  const toggle = (key: keyof AppSettings) => (
    <Switch
      checked={Boolean(settings[key])}
      onCheckedChange={(v) => updateSettings({ [key]: v })}
      aria-label={t(key)}
    />
  );
  return (
    <>
      <section className="mt-6">
        <SectionTitle>{t("language")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <SelectableCard selected={settings.language === "ar"} onClick={() => updateSettings({ language: "ar" })}>
            <span className="font-semibold">{t("arabic")}</span>
          </SelectableCard>
          <SelectableCard selected={settings.language === "en"} onClick={() => updateSettings({ language: "en" })}>
            <span className="font-semibold">{t("english")}</span>
          </SelectableCard>
        </div>
      </section>
      <section className="mt-6">
        <SectionTitle>{t("theme")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <SelectableCard selected={settings.theme === "light"} onClick={() => updateSettings({ theme: "light" })}>
            <span className="flex items-center gap-2 font-semibold">
              <Sun className="size-4" strokeWidth={2} />
              {t("theme_light")}
            </span>
          </SelectableCard>
          <SelectableCard selected={settings.theme === "dark"} onClick={() => updateSettings({ theme: "dark" })}>
            <span className="flex items-center gap-2 font-semibold">
              <Moon className="size-4" strokeWidth={2} />
              {t("theme_dark")}
            </span>
          </SelectableCard>
        </div>
      </section>
      <section className="mt-6">
        <SectionTitle>{lang === "ar" ? "تفضيلات التطبيق" : "App preferences"}</SectionTitle>
        <Panel className="divide-y divide-border/60 p-0">
          {(["sound", "haptics", "animations", "hide_previews"] as const).map((key) => (
            <div key={key} className="flex items-center justify-between gap-4 px-4 py-3.5">
              <span className="text-sm font-medium">{t(key)}</span>
              {toggle(key)}
            </div>
          ))}
        </Panel>
      </section>
      <section className="mt-6">
        <SectionTitle>{t("privacy")}</SectionTitle>
        <Panel className="p-4">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "اختيارات الليلة مؤقتة على الجهاز. تذكّر الاسمين اختياري، ومسح البيانات المحلية لا يحذف حسابك ولا أصدقاءك على Cloud."
              : "Night choices stay temporary on this device. Remembering both names is optional, and clearing local data never deletes your account or Cloud friends."}
          </p>
        </Panel>
      </section>
      <div className="mt-8">
        <AhButton variant="danger" block onClick={() => setConfirmReset(true)}>
          {lang === "ar" ? "مسح بيانات اللعب المحلي" : "Reset local play data"}
        </AhButton>
      </div>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={lang === "ar" ? "مسح بيانات اللعب المحلي؟" : t("reset_confirm")}
        body={
          lang === "ar"
            ? "ده يمسح إعدادات وجلسات وبطاقات وتاريخ اللعب على الجهاز فقط. لا يحذف حسابك ولا أصدقاءك ولا بيانات المزامنة على Cloud."
            : "This clears on-device play settings, sessions, cards and history only. It does not delete your account, friends, or Cloud sync data."
        }
        confirmLabel={lang === "ar" ? "مسح البيانات المحلية" : t("reset_yes")}
        destructive
        onConfirm={() => {
          resetAll();
          navigate({ to: "/" });
        }}
      />
    </>
  );
}
