import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Copy, Moon, ShieldBan, Trash2, UserPlus, UsersRound, X } from "lucide-react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader, SectionTitle } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { OnlineGameLobbyPanel } from "@/components/afterhours/onlineGameLobby";
import { OnlineNightPreparationPanel } from "@/components/afterhours/onlineNightPreparation";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/auth";
import { useFriends, type FriendConnection } from "@/lib/auth/friends";
import { useRemoteNightInvitations, useRemotePartnerPresence } from "@/lib/remote/nightInvitations";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/friends")({
  head: () => ({
    meta: [
      { title: "الأصدقاء واللعب أونلاين — AFTER HOURS" },
      {
        name: "description",
        content: "أضف أصدقاءك بالـ ID، ابعت دعوات ليلة أونلاين، وجهّز اللوبي قبل ما تبدأوا.",
      },
      { property: "og:title", content: "الأصدقاء واللعب أونلاين — AFTER HOURS" },
      {
        property: "og:description",
        content: "دعوات الليالي أونلاين وإدارة قائمة أصدقائك في AFTER HOURS.",
      },
    ],
  }),
  component: FriendsPage,
});

function FriendsPage() {
  const { lang } = useI18n();
  const { loading: authLoading, user, profile } = useAuth();
  const { items, loading, error, sendRequest, accept, reject, remove, block, unblock } = useFriends();
  const {
    invitations,
    session,
    loading: nightLoading,
    error: nightError,
    send: sendNight,
    respond: respondNight,
    cancelInvitation,
    cancelSession,
  } = useRemoteNightInvitations();
  const partnerPresence = useRemotePartnerPresence(session?.sessionId ?? null, session?.mySlot ?? null);
  const [publicId, setPublicId] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [nightActionId, setNightActionId] = useState<string | null>(null);

  const incoming = useMemo(() => items.filter((item) => item.status === "pending" && item.direction === "incoming"), [items]);
  const outgoing = useMemo(() => items.filter((item) => item.status === "pending" && item.direction === "outgoing"), [items]);
  const friends = useMemo(() => items.filter((item) => item.status === "accepted"), [items]);
  const blocked = useMemo(() => items.filter((item) => item.status === "blocked" && item.blockedByMe), [items]);
  const incomingNights = useMemo(() => invitations.filter((item) => item.direction === "incoming"), [invitations]);
  const outgoingNights = useMemo(() => invitations.filter((item) => item.direction === "outgoing"), [invitations]);
  const pendingNightByFriendship = useMemo(() => new Map(invitations.map((item) => [item.friendshipId, item])), [invitations]);
  const commandPreparationOpen = Boolean(
    session && (!session.phase || session.phase === "night_preparation" || session.phase === "command_preparation"),
  );
  const gameLobbyOpen = Boolean(
    session && (session.phase === "game_lobby" || session.phase === "game_selected"),
  );

  if (authLoading) {
    return <Screen className="flex items-center justify-center"><p className="text-sm text-muted-foreground">{lang === "ar" ? "جاري التحميل…" : "Loading…"}</p></Screen>;
  }

  if (!user) {
    return (
      <Screen>
        <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "الأصدقاء" : "Friends"} />
        <div className="pt-12">
          <EmptyState
            emoji="LockKeyhole"
            title={lang === "ar" ? "سجّل دخولك الأول" : "Sign in first"}
            body={lang === "ar" ? "الأصدقاء واللعب أونلاين مرتبطين بحسابك الشخصي." : "Friends and online play are tied to your personal account."}
            action={<Link to="/" className="text-sm font-semibold text-primary">{lang === "ar" ? "العودة لتسجيل الدخول" : "Back to sign in"}</Link>}
          />
        </div>
      </Screen>
    );
  }

  const run = async (id: string, fn: () => Promise<{ error: string | null }>) => {
    setActionId(id);
    await fn();
    setActionId(null);
  };
  const runNight = async (id: string, fn: () => Promise<{ error: string | null }>) => {
    setNightActionId(id);
    await fn();
    setNightActionId(null);
  };

  return (
    <>
      <Screen>
        <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "الأصدقاء واللعب أونلاين" : "Friends & Online Play"} />

        {session ? (
          <Panel className="mt-6 space-y-4 border-primary/30">
            <div className="flex items-center gap-3">
              {session.partnerAvatarUrl ? <img src={session.partnerAvatarUrl} alt="" className="size-12 rounded-full object-cover" /> : <span className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground"><Moon className="size-5" /></span>}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-primary">{lang === "ar" ? "ليلة أونلاين مفتوحة" : "Online night open"}</p>
                <p className="truncate text-h3">{session.partnerDisplayName || session.partnerPublicId}</p>
                <p className="text-xs text-muted-foreground">
                  {commandPreparationOpen
                    ? (lang === "ar" ? "ابدأوا بتجهيز أحكام كل طرف بشكل خاص." : "Start by preparing each partner's private commands.")
                    : session.phase === "game_selected"
                      ? (lang === "ar" ? "تم اعتماد اختيار اللعبة من الطرفين. تقدروا تغيّروه قبل بدء اللعبة." : "Both partners confirmed the game. You can still change it before play begins.")
                      : session.phase === "game_lobby"
                        ? (lang === "ar" ? "التجهيز اكتمل. اختاروا اللعبة وأكدوا عليها معًا." : "Preparation is complete. Choose and confirm the game together.")
                        : (lang === "ar" ? "الأحكام جاهزة. كملوا حدود واختيارات وإرشادات السهرة." : "Commands are ready. Continue with boundaries, choices and pre-night guidance.")}
                </p>
              </div>
            </div>
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-border bg-muted/50 px-3 py-2.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <span
                  className={`size-2.5 rounded-full ${
                    partnerPresence === "online"
                      ? "bg-emerald-500"
                      : partnerPresence === "away"
                        ? "bg-accent"
                        : "animate-pulse bg-muted-foreground"
                  }`}
                  aria-hidden
                />
                {partnerPresence === "online"
                  ? (lang === "ar" ? "شريكك متصل بالليلة" : "Your partner is connected")
                  : partnerPresence === "away"
                    ? (lang === "ar" ? "في انتظار شريكك…" : "Waiting for your partner…")
                    : (lang === "ar" ? "جاري التحقق من اتصال شريكك…" : "Checking your partner's connection…")}
              </div>
              {partnerPresence === "away" ? (
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  {lang === "ar"
                    ? "حالة اللعبة محفوظة على الخادم وهتكمل تلقائيًا لما يرجع. تقدر تنهي الليلة بدون عقوبة، وساعتها تُمسح بيانات اللعب السرية المؤقتة."
                    : "The server keeps the game state ready to resume when they return. You can end the night without penalty, which purges transient private game data."}
                </p>
              ) : null}
            </div>
            {commandPreparationOpen ? (
              <Link
                to="/night/online/commands"
                className="press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-accent-foreground"
              >
                <Moon className="size-4" />
                {lang === "ar" ? "جهّز أحكامي" : "Prepare my commands"}
              </Link>
            ) : null}
            <AhButton variant="danger" size="sm" block disabled={nightActionId === session.sessionId} onClick={() => void runNight(session.sessionId, cancelSession)}>
              {lang === "ar" ? "إلغاء الليلة الأونلاين" : "Cancel online night"}
            </AhButton>
          </Panel>
        ) : null}

        {session && !commandPreparationOpen && !gameLobbyOpen ? <OnlineNightPreparationPanel session={session} lang={lang} /> : null}
        {session && gameLobbyOpen ? <OnlineGameLobbyPanel session={session} lang={lang} /> : null}

        {incomingNights.length > 0 ? (
          <FriendSection title={lang === "ar" ? "دعوات سهرة وصلتلك" : "Night invitations"}>
            {incomingNights.map((invite) => (
              <Panel key={invite.invitationId} className="space-y-4 border-accent/35 p-4">
                <div className="flex items-center gap-3">
                  {invite.otherAvatarUrl ? <img src={invite.otherAvatarUrl} alt="" className="size-11 rounded-full object-cover" /> : <span className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground"><Moon className="size-5" /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold">{invite.otherDisplayName || invite.otherPublicId}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {lang === "ar" ? `${invite.otherDisplayName || "صاحبك"} عايز يبدأ جولة معاك، يلا نقضي ليلة سعيدة؟` : `${invite.otherDisplayName || "Your friend"} wants to start a night with you.`}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <AhButton size="sm" block disabled={nightActionId === invite.invitationId} onClick={() => void runNight(invite.invitationId, () => respondNight(invite.invitationId, true))}>{lang === "ar" ? "يلا نبدأ" : "Accept"}</AhButton>
                  <AhButton variant="outline" size="sm" block disabled={nightActionId === invite.invitationId} onClick={() => void runNight(invite.invitationId, () => respondNight(invite.invitationId, false))}>{lang === "ar" ? "مش دلوقتي" : "Not now"}</AhButton>
                </div>
              </Panel>
            ))}
          </FriendSection>
        ) : null}

        {outgoingNights.length > 0 ? (
          <FriendSection title={lang === "ar" ? "مستنيين الرد" : "Waiting for a reply"}>
            {outgoingNights.map((invite) => (
              <Panel key={invite.invitationId} className="space-y-3 p-4">
                <p className="text-sm font-bold">{invite.otherDisplayName || invite.otherPublicId}</p>
                <p className="text-xs text-muted-foreground">{lang === "ar" ? "الدعوة وصلت. الليلة مش هتبدأ غير لما الطرف التاني يوافق." : "Invitation sent. The night starts only after acceptance."}</p>
                <AhButton variant="outline" size="sm" block disabled={nightActionId === invite.invitationId} onClick={() => void runNight(invite.invitationId, () => cancelInvitation(invite.invitationId))}><X className="size-4" />{lang === "ar" ? "إلغاء الدعوة" : "Cancel invitation"}</AhButton>
              </Panel>
            ))}
          </FriendSection>
        ) : null}

        {nightError ? <p className="mt-4 text-xs text-destructive">{nightError}</p> : null}

        <Panel className="mt-6 space-y-3">
          <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "الـ ID الشخصي بتاعك" : "Your personal ID"}</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-xl bg-muted px-4 py-3 text-sm font-bold tracking-wider">{profile?.public_id ?? "—"}</code>
            <AhButton variant="outline" size="sm" disabled={!profile?.public_id} onClick={async () => { if (!profile?.public_id) return; await navigator.clipboard.writeText(profile.public_id); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? (lang === "ar" ? "اتنسخ" : "Copied") : lang === "ar" ? "نسخ" : "Copy"}
            </AhButton>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "ابعت الـ ID ده للشخص اللي عايز تضيفه. الـ ID الداخلي لحسابك عمره ما بيتعرض." : "Share this ID with someone you want to add. Your internal account UUID is never exposed."}</p>
        </Panel>

        <section className="mt-6">
          <SectionTitle>{lang === "ar" ? "إضافة صديق" : "Add a friend"}</SectionTitle>
          <Panel className="space-y-3">
            <Input value={publicId} onChange={(event) => setPublicId(event.target.value.toUpperCase())} placeholder="AH-12AB34CD" dir="ltr" className="h-12 rounded-xl font-mono uppercase tracking-wider" />
            <AhButton block disabled={sending || publicId.trim().length < 4} onClick={async () => { setSending(true); const result = await sendRequest(publicId); if (!result.error) setPublicId(""); setSending(false); }}>
              <UserPlus className="size-4" />{sending ? (lang === "ar" ? "جاري الإرسال…" : "Sending…") : lang === "ar" ? "إرسال طلب صداقة" : "Send friend request"}
            </AhButton>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </Panel>
        </section>

        {incoming.length > 0 ? <FriendSection title={lang === "ar" ? "طلبات وصلتلك" : "Incoming requests"}>{incoming.map((item) => <FriendRow key={item.friendshipId} item={item}><div className="grid grid-cols-2 gap-2"><AhButton size="sm" block disabled={actionId === item.friendshipId} onClick={() => void run(item.friendshipId, () => accept(item.friendshipId))}>{lang === "ar" ? "قبول" : "Accept"}</AhButton><AhButton variant="outline" size="sm" block disabled={actionId === item.friendshipId} onClick={() => void run(item.friendshipId, () => reject(item.friendshipId))}>{lang === "ar" ? "رفض" : "Decline"}</AhButton></div></FriendRow>)}</FriendSection> : null}

        {friends.length > 0 ? (
          <FriendSection title={lang === "ar" ? "أصدقاؤك" : "Your friends"}>
            {friends.map((item) => {
              const pendingNight = pendingNightByFriendship.get(item.friendshipId);
              return (
                <FriendRow key={item.friendshipId} item={item}>
                  <AhButton block size="sm" disabled={Boolean(session) || Boolean(pendingNight) || nightLoading || nightActionId === item.friendshipId} onClick={() => void runNight(item.friendshipId, () => sendNight(item.friendshipId))}>
                    <Moon className="size-4" />{pendingNight ? (pendingNight.direction === "incoming" ? (lang === "ar" ? "عندك دعوة منه فوق" : "Invitation above") : (lang === "ar" ? "الدعوة اتبعتت" : "Invitation sent")) : lang === "ar" ? "ابدأ ليلة معاه" : "Start a night"}
                  </AhButton>
                  <div className="grid grid-cols-2 gap-2">
                    <AhButton variant="outline" size="sm" block disabled={actionId === item.friendshipId || Boolean(session)} onClick={() => void run(item.friendshipId, () => remove(item.friendshipId))}><Trash2 className="size-4" />{lang === "ar" ? "إزالة" : "Remove"}</AhButton>
                    <AhButton variant="outline" size="sm" block disabled={actionId === item.friendshipId || Boolean(session)} onClick={() => void run(item.friendshipId, () => block(item.friendshipId))}><ShieldBan className="size-4" />{lang === "ar" ? "حظر" : "Block"}</AhButton>
                  </div>
                </FriendRow>
              );
            })}
          </FriendSection>
        ) : null}

        {outgoing.length > 0 ? <FriendSection title={lang === "ar" ? "طلبات بعتها" : "Sent requests"}>{outgoing.map((item) => <FriendRow key={item.friendshipId} item={item}><AhButton variant="outline" size="sm" block disabled={actionId === item.friendshipId} onClick={() => void run(item.friendshipId, () => remove(item.friendshipId))}>{lang === "ar" ? "إلغاء الطلب" : "Cancel request"}</AhButton></FriendRow>)}</FriendSection> : null}

        {blocked.length > 0 ? <FriendSection title={lang === "ar" ? "المحظورون" : "Blocked"}>{blocked.map((item) => <FriendRow key={item.friendshipId} item={item}><AhButton variant="outline" size="sm" block disabled={actionId === item.friendshipId} onClick={() => void run(item.friendshipId, () => unblock(item.friendshipId))}>{lang === "ar" ? "إلغاء الحظر" : "Unblock"}</AhButton></FriendRow>)}</FriendSection> : null}

        {!loading && items.length === 0 ? <div className="mt-8"><EmptyState emoji="UsersRound" title={lang === "ar" ? "لسه مفيش أصدقاء" : "No friends yet"} body={lang === "ar" ? "ضيف شخص بالـ ID بتاعه. بعد ما يقبل، هيظهر هنا وتقدر تبعتله دعوة سهرة." : "Add someone using their ID. Once accepted, you can invite them to an online night."} /></div> : null}
      </Screen>
      <BottomNavigation />
    </>
  );
}

function FriendSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-6"><SectionTitle>{title}</SectionTitle><div className="grid gap-3">{children}</div></section>;
}

function FriendRow({ item, children }: { item: FriendConnection; children: React.ReactNode }) {
  return (
    <Panel className="space-y-3 p-4">
      <div className="flex items-center gap-3">
        {item.avatarUrl ? <img src={item.avatarUrl} alt="" className="size-11 rounded-full object-cover" /> : <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground"><UsersRound className="size-5" /></span>}
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.displayName || item.publicId}</p><p className="truncate font-mono text-xs text-muted-foreground" dir="ltr">{item.publicId}</p></div>
      </div>
      {children}
    </Panel>
  );
}
