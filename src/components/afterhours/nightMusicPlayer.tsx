import { ExternalLink, Headphones, Link2, Music2, Pause, Play, Square, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";

export const OPEN_NIGHT_MUSIC_EVENT = "after-hours:open-music";

type ExternalTrack = { kind: "embed" | "audio"; src: string; provider: string };

const NIGHT_MUSIC_PRESETS = [
  {
    id: "soft-jazz",
    titleAr: "جاز هادئ",
    titleEn: "Soft jazz",
    detailAr: "إيقاع دافئ لبداية هادئة",
    detailEn: "A warm, gentle opening",
    url: "https://www.youtube.com/watch?v=aU7D7WsPF7U",
  },
  {
    id: "bossa-lofi",
    titleAr: "بوسا ولوفاي",
    titleEn: "Bossa & lofi",
    detailAr: "مزاج ناعم وخفيف",
    detailEn: "A light, smooth mood",
    url: "https://www.youtube.com/watch?v=56llPN9tS88",
  },
  {
    id: "late-night",
    titleAr: "جاز آخر الليل",
    titleEn: "Late-night jazz",
    detailAr: "أجواء أعمق وأكثر هدوءًا",
    detailEn: "A deeper late-night atmosphere",
    url: "https://www.youtube.com/watch?v=neV3EPgvZ3g",
  },
] as const;

function parseExternalTrack(value: string): ExternalTrack | null {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be" || host.endsWith("youtube.com")) {
      const id = host === "youtu.be"
        ? url.pathname.split("/").filter(Boolean)[0]
        : url.searchParams.get("v") || url.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1];
      return id
        ? { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`, provider: "YouTube" }
        : null;
    }

    if (host.endsWith("spotify.com")) {
      const match = url.pathname.match(/\/(track|playlist|album|episode)\/([^/?]+)/);
      return match
        ? { kind: "embed", src: `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator`, provider: "Spotify" }
        : null;
    }

    if (host.endsWith("soundcloud.com")) {
      return {
        kind: "embed",
        src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.toString())}&auto_play=true`,
        provider: "SoundCloud",
      };
    }

    if (/\.(mp3|m4a|aac|wav|ogg)(?:$|\?)/i.test(url.pathname + url.search)) {
      return { kind: "audio", src: url.toString(), provider: "رابط صوتي" };
    }
  } catch {
    return null;
  }
  return null;
}

export function NightMusicPlayer() {
  const { lang } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [trackName, setTrackName] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [externalUrl, setExternalUrl] = useState("");
  const [externalTrack, setExternalTrack] = useState<ExternalTrack | null>(null);
  const [externalError, setExternalError] = useState<string | null>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_NIGHT_MUSIC_EVENT, show);
    return () => window.removeEventListener(OPEN_NIGHT_MUSIC_EVENT, show);
  }, []);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  const clearExternal = () => {
    setExternalTrack(null);
    setExternalError(null);
  };

  const chooseTrack = (file: File | undefined) => {
    if (!file) return;
    clearExternal();
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setTrackName(file.name);
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = nextUrl;
    audio.volume = volume;
    void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  const activateExternalTrack = (value: string) => {
    const parsed = parseExternalTrack(value);
    if (!parsed) {
      setExternalError(
        lang === "ar"
          ? "تعذر تشغيل هذا المصدر. جرّب رابطًا آخر من YouTube أو Spotify أو SoundCloud."
          : "This source could not be played. Try another YouTube, Spotify, SoundCloud, or direct-audio link.",
      );
      return;
    }
    const audio = audioRef.current;
    audio?.pause();
    setPlaying(false);
    setTrackName(null);
    setExternalError(null);
    setExternalUrl(value);
    setExternalTrack(parsed);
    if (parsed.kind === "audio" && audio) {
      audio.src = parsed.src;
      audio.volume = volume;
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const playExternal = () => activateExternalTrack(externalUrl);
  const playPreset = (url: string) => activateExternalTrack(url);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio || (!trackName && externalTrack?.kind !== "audio")) return;
    if (audio.paused) {
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      audio.pause();
      setPlaying(false);
    }
  };

  const stop = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
    setTrackName(null);
    setExternalTrack(null);
    setExternalUrl("");
    setPlaying(false);
    setOpen(false);
  };

  const active = Boolean(trackName || externalTrack);

  return (
    <>
      <audio ref={audioRef} onEnded={() => setPlaying(false)} preload="metadata" />

      {active && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-28 end-4 z-40 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-elegant press active:press-active"
          aria-label={lang === "ar" ? "فتح موسيقى الليلة" : "Open night music"}
        >
          <Headphones className="size-7" />
        </button>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/25 p-3" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="night-music-title"
            className="surface-card max-h-[92vh] w-full max-w-md animate-rise space-y-5 overflow-y-auto rounded-3xl p-5"
          >
            <header className="flex items-start gap-3">
              <img
                src="/assets/illustrations/music.webp"
                alt=""
                className="h-24 w-28 shrink-0 rounded-2xl object-contain"
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <h2 id="night-music-title" className="text-h2">
                  {lang === "ar" ? "موسيقى الليلة" : "Night music"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {lang === "ar"
                    ? "شغّلوا موسيقى هادئة وحميمية من YouTube أو Spotify أو SoundCloud، أو اختاروا ملفًا من الجهاز."
                    : "Play a calm, intimate selection from YouTube, Spotify or SoundCloud, or choose a local file."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground"
                aria-label={lang === "ar" ? "إغلاق المشغّل" : "Close player"}
              >
                <X className="size-5" />
              </button>
            </header>

            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Music2 className="size-4 text-primary" />
                <h3 className="text-sm font-bold">{lang === "ar" ? "قوائم مختارة داخل التطبيق" : "Curated in-app playlists"}</h3>
              </div>
              <div className="grid gap-2">
                {NIGHT_MUSIC_PRESETS.map((preset) => {
                  const selected = externalUrl === preset.url && Boolean(externalTrack);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => playPreset(preset.url)}
                      className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 text-start transition-colors press ${selected ? "border-primary bg-primary/10" : "border-border bg-surface-strong"}`}
                    >
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-full ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                        <Play className="size-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{lang === "ar" ? preset.titleAr : preset.titleEn}</span>
                        <span className="block text-xs text-muted-foreground">{lang === "ar" ? preset.detailAr : preset.detailEn}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-border bg-surface-strong p-4">
              <label htmlFor="external-music-url" className="flex items-center gap-2 text-sm font-bold">
                <Link2 className="size-4 text-primary" />
                {lang === "ar" ? "رابط الأغنية أو القائمة" : "Song or playlist link"}
              </label>
              <Input
                id="external-music-url"
                dir="ltr"
                inputMode="url"
                placeholder="YouTube / Spotify / SoundCloud"
                value={externalUrl}
                onChange={(event) => setExternalUrl(event.target.value)}
              />
              <button
                type="button"
                onClick={playExternal}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 font-bold text-primary-foreground press"
              >
                <Play className="size-5" />
                {lang === "ar" ? "تشغيل الرابط" : "Play link"}
              </button>
              {externalError ? <p className="text-xs text-destructive">{externalError}</p> : null}
              <div className="grid grid-cols-2 gap-2">
                <a
                  href="https://www.youtube.com/results?search_query=sensual+romantic+intimate+playlist"
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border text-xs font-bold text-primary"
                >
                  <ExternalLink className="size-4" />
                  {lang === "ar" ? "اقتراحات YouTube" : "YouTube ideas"}
                </a>
                <a
                  href="https://open.spotify.com/search/sensual%20romantic%20intimate"
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border text-xs font-bold text-primary"
                >
                  <ExternalLink className="size-4" />
                  {lang === "ar" ? "اقتراحات Spotify" : "Spotify ideas"}
                </a>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "اختاروا قائمة مناسبة ثم انسخوا رابطها هنا. بعض المحتوى قد يطلب تسجيل الدخول لدى المنصة."
                  : "Choose a suitable playlist and paste its link here. Some content may require signing in with the provider."}
              </p>
            </div>

            {externalTrack?.kind === "embed" ? (
              <div className="overflow-hidden rounded-2xl border border-border bg-black">
                <iframe
                  key={externalTrack.src}
                  src={externalTrack.src}
                  title={`${externalTrack.provider} player`}
                  className="h-56 w-full"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="eager"
                />
              </div>
            ) : null}

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">{lang === "ar" ? "أو من الجهاز" : "or from device"}</span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-secondary px-5 font-semibold text-secondary-foreground press active:press-active">
              <Upload className="size-5" />
              {trackName
                ? lang === "ar" ? "اختيار ملف آخر" : "Choose another file"
                : lang === "ar" ? "اختيار ملف صوتي" : "Choose audio file"}
              <input type="file" accept="audio/*" className="sr-only" onChange={(event) => chooseTrack(event.target.files?.[0])} />
            </label>

            {trackName || externalTrack?.kind === "audio" ? (
              <>
                <div className="rounded-2xl border border-border bg-surface-strong p-4 text-center">
                  <p className="truncate text-sm font-bold" dir="auto">
                    {trackName || externalTrack?.provider}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {playing ? (lang === "ar" ? "تعمل الآن" : "Playing now") : (lang === "ar" ? "متوقفة مؤقتًا" : "Paused")}
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={togglePlayback}
                    className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-elegant"
                    aria-label={playing ? (lang === "ar" ? "إيقاف مؤقت" : "Pause") : lang === "ar" ? "تشغيل" : "Play"}
                  >
                    {playing ? <Pause className="size-6" /> : <Play className="size-6" />}
                  </button>
                  <button
                    type="button"
                    onClick={stop}
                    className="flex size-12 items-center justify-center rounded-full border border-border bg-surface text-destructive"
                    aria-label={lang === "ar" ? "إيقاف وإزالة المقطع" : "Stop and remove track"}
                  >
                    <Square className="size-5" />
                  </button>
                </div>
                <label className="block space-y-2 text-sm font-semibold">
                  <span>{lang === "ar" ? "مستوى الصوت" : "Volume"}</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(event) => {
                      const nextVolume = Number(event.target.value);
                      setVolume(nextVolume);
                      if (audioRef.current) audioRef.current.volume = nextVolume;
                    }}
                    className="w-full accent-primary"
                  />
                </label>
              </>
            ) : null}

            {active ? (
              <button type="button" onClick={stop} className="w-full text-xs font-semibold text-destructive">
                {lang === "ar" ? "إيقاف الموسيقى وإزالة المصدر" : "Stop music and remove source"}
              </button>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  );
}
