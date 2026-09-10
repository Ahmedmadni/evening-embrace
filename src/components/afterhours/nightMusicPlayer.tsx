import {
  ExternalLink,
  Link2,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const OPEN_NIGHT_MUSIC_EVENT = "after-hours:open-music";

type ExternalTrack = {
  kind: "embed" | "audio";
  src: string;
  provider: string;
  thumbnail: string;
};

type MusicPreset = {
  id: string;
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  url: string;
  provider: "YouTube" | "Spotify";
  thumbnail: string;
};

const MUSIC_ARTWORK = "/assets/illustrations/music.webp";
const youtubeArtwork = (id: string) =>
  `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Large, privacy-safe catalog: sources stay with their official streaming provider. */
const NIGHT_MUSIC_PRESETS: readonly MusicPreset[] = [
  {
    id: "soft-jazz",
    titleAr: "جاز هادي للاتنين",
    titleEn: "Soft jazz for two",
    detailAr: "افتتاحية دافية وناعمة",
    detailEn: "A warm, gentle opening",
    url: "https://www.youtube.com/watch?v=aU7D7WsPF7U",
    provider: "YouTube",
    thumbnail: youtubeArtwork("aU7D7WsPF7U"),
  },
  {
    id: "bossa-lofi",
    titleAr: "بوسا ولوفاي",
    titleEn: "Bossa & lofi",
    detailAr: "مزاج خفيف وقريب",
    detailEn: "A light, close mood",
    url: "https://www.youtube.com/watch?v=56llPN9tS88",
    provider: "YouTube",
    thumbnail: youtubeArtwork("56llPN9tS88"),
  },
  {
    id: "late-night",
    titleAr: "جاز آخر الليل",
    titleEn: "Late-night jazz",
    detailAr: "أهدى وأعمق بعد نص الليل",
    detailEn: "Deeper after midnight",
    url: "https://www.youtube.com/watch?v=neV3EPgvZ3g",
    provider: "YouTube",
    thumbnail: youtubeArtwork("neV3EPgvZ3g"),
  },
  {
    id: "romantic-sax",
    titleAr: "ساكس رومانسي",
    titleEn: "Romantic sax",
    detailAr: "ساكس ناعم وإضاءة هادية",
    detailEn: "Soft sax and low lights",
    url: "https://www.youtube.com/watch?v=OgAs5JILTN4",
    provider: "YouTube",
    thumbnail: youtubeArtwork("OgAs5JILTN4"),
  },
  {
    id: "slow-jazz",
    titleAr: "سلو جاز",
    titleEn: "Slow jazz",
    detailAr: "إيقاع بطّيء للعب الهادي",
    detailEn: "Slow rhythm for calm play",
    url: "https://www.youtube.com/watch?v=wWDZBwu8Jm8",
    provider: "YouTube",
    thumbnail: youtubeArtwork("wWDZBwu8Jm8"),
  },
  {
    id: "jazz-soul",
    titleAr: "جاز وسول",
    titleEn: "Jazz & soul",
    detailAr: "دفا السول مع جاز ليلي",
    detailEn: "Soul warmth with night jazz",
    url: "https://www.youtube.com/watch?v=b5DSERS-9Wg",
    provider: "YouTube",
    thumbnail: youtubeArtwork("b5DSERS-9Wg"),
  },
  {
    id: "lovers-jazz",
    titleAr: "جاز للعشاق",
    titleEn: "Jazz for lovers",
    detailAr: "سهرة رايقة من غير استعجال",
    detailEn: "An unhurried evening",
    url: "https://www.youtube.com/watch?v=ICPWTl8sBpA",
    provider: "YouTube",
    thumbnail: youtubeArtwork("ICPWTl8sBpA"),
  },
  {
    id: "night-drive",
    titleAr: "ساكس مشوار بالليل",
    titleEn: "Night-drive sax",
    detailAr: "مود جريء وانسيابي",
    detailEn: "A bold, flowing mood",
    url: "https://www.youtube.com/watch?v=f72ZHgvLr68",
    provider: "YouTube",
    thumbnail: youtubeArtwork("f72ZHgvLr68"),
  },
  {
    id: "velvet-vocals",
    titleAr: "صوت مخملي",
    titleEn: "Velvet vocals",
    detailAr: "غنا ناعم وقريب",
    detailEn: "Soft, intimate vocals",
    url: "https://www.youtube.com/watch?v=gn2y3sIEK8I",
    provider: "YouTube",
    thumbnail: youtubeArtwork("gn2y3sIEK8I"),
  },
  {
    id: "midnight-checkin",
    titleAr: "ميعاد نص الليل",
    titleEn: "Midnight check-in",
    detailAr: "لحظات بطيئة للاتنين",
    detailEn: "Slow moments for two",
    url: "https://www.youtube.com/watch?v=iQjkkcTNV2Q",
    provider: "YouTube",
    thumbnail: youtubeArtwork("iQjkkcTNV2Q"),
  },
  {
    id: "romantic-classics",
    titleAr: "رومانسي كلاسيك",
    titleEn: "Romantic classics",
    detailAr: "اختيارات هادية ومألوفة",
    detailEn: "Calm familiar favorites",
    url: "https://www.youtube.com/watch?v=hOk-5fXQbI8",
    provider: "YouTube",
    thumbnail: youtubeArtwork("hOk-5fXQbI8"),
  },
  {
    id: "lounge-vocals",
    titleAr: "لاونج وصوت هادي",
    titleEn: "Late lounge vocals",
    detailAr: "أجواء لاونج ناعمة",
    detailEn: "Soft late-lounge atmosphere",
    url: "https://www.youtube.com/watch?v=-fJKvOyyvqE",
    provider: "YouTube",
    thumbnail: youtubeArtwork("-fJKvOyyvqE"),
  },
  {
    id: "bedroom-jams",
    titleAr: "سلو جامز",
    titleEn: "Bedroom jams",
    detailAr: "R&B بطيء وجريء",
    detailEn: "Bold slow R&B",
    url: "https://open.spotify.com/playlist/3NJt9AdW0HpyPTe8WP5XRi",
    provider: "Spotify",
    thumbnail: MUSIC_ARTWORK,
  },
  {
    id: "slow-rnb",
    titleAr: "آر أند بي للسهرة",
    titleEn: "Late-night R&B",
    detailAr: "قائمة طويلة للسهرة",
    detailEn: "A long after-dark selection",
    url: "https://open.spotify.com/playlist/0CmoCN8EZarkZ13ZAb4nmd",
    provider: "Spotify",
    thumbnail: MUSIC_ARTWORK,
  },
  {
    id: "hot-pop",
    titleAr: "بوب جريء",
    titleEn: "Bold pop",
    detailAr: "بوب ناعم بإيقاع أعلى",
    detailEn: "Smooth pop with more pulse",
    url: "https://open.spotify.com/playlist/54iTogQaeFaBQlGqsz5hg2",
    provider: "Spotify",
    thumbnail: MUSIC_ARTWORK,
  },
  {
    id: "deep-slow-jams",
    titleAr: "سلو جامز تقيلة",
    titleEn: "Deep slow jams",
    detailAr: "اختيارات R&B أجرأ",
    detailEn: "A bolder R&B set",
    url: "https://open.spotify.com/playlist/6tlk57v2UfLiNJzeydc4OD",
    provider: "Spotify",
    thumbnail: MUSIC_ARTWORK,
  },
  {
    id: "bedroom-pop",
    titleAr: "بوب هادي",
    titleEn: "Bedroom pop",
    detailAr: "ناعم وحديث وخفيف",
    detailEn: "Soft, modern and light",
    url: "https://open.spotify.com/playlist/37i9dQZF1DXcxvFzl58uP7",
    provider: "Spotify",
    thumbnail: MUSIC_ARTWORK,
  },
  {
    id: "night-playlist",
    titleAr: "قائمة آخر الليل",
    titleEn: "After-dark playlist",
    detailAr: "مزيج طويل يكمل مع اللعب",
    detailEn: "A long mix that follows the game",
    url: "https://open.spotify.com/playlist/5L1mU7TkGB3VM4gWxyqKVj",
    provider: "Spotify",
    thumbnail: MUSIC_ARTWORK,
  },
] as const;

function parseExternalTrack(value: string): ExternalTrack | null {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be" || host.endsWith("youtube.com")) {
      const id =
        host === "youtu.be"
          ? url.pathname.split("/").filter(Boolean)[0]
          : url.searchParams.get("v") ||
            url.pathname.match(/\/(?:shorts|embed)\/([^/?]+)/)?.[1];
      return id
        ? {
            kind: "embed",
            src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1`,
            provider: "YouTube",
            thumbnail: youtubeArtwork(id),
          }
        : null;
    }

    if (host.endsWith("spotify.com")) {
      const match = url.pathname.match(
        /\/(track|playlist|album|episode)\/([^/?]+)/,
      );
      return match
        ? {
            kind: "embed",
            src: `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator`,
            provider: "Spotify",
            thumbnail: MUSIC_ARTWORK,
          }
        : null;
    }

    if (host.endsWith("soundcloud.com")) {
      return {
        kind: "embed",
        src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.toString())}&auto_play=true`,
        provider: "SoundCloud",
        thumbnail: MUSIC_ARTWORK,
      };
    }

    if (/\.(mp3|m4a|aac|wav|ogg)(?:$|\?)/i.test(url.pathname + url.search)) {
      return {
        kind: "audio",
        src: url.toString(),
        provider: "رابط صوتي",
        thumbnail: MUSIC_ARTWORK,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function Artwork({ src, className }: { src: string; className: string }) {
  return (
    <img
      src={src}
      alt=""
      className={className}
      aria-hidden
      onError={(event) => {
        if (!event.currentTarget.src.endsWith(MUSIC_ARTWORK))
          event.currentTarget.src = MUSIC_ARTWORK;
      }}
    />
  );
}

export function NightMusicPlayer() {
  const { lang } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [trackName, setTrackName] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [manualTitle, setManualTitle] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);
  const [externalUrl, setExternalUrl] = useState("");
  const [externalTrack, setExternalTrack] = useState<ExternalTrack | null>(
    null,
  );
  const [externalError, setExternalError] = useState<string | null>(null);

  const selectedPreset =
    NIGHT_MUSIC_PRESETS.find((preset) => preset.id === activePresetId) ?? null;
  const active = Boolean(trackName || externalTrack);
  const displayTitle = selectedPreset
    ? lang === "ar"
      ? selectedPreset.titleAr
      : selectedPreset.titleEn
    : trackName ||
      manualTitle ||
      externalTrack?.provider ||
      (lang === "ar" ? "موسيقى الليلة" : "Night music");
  const activeThumbnail =
    selectedPreset?.thumbnail || externalTrack?.thumbnail || MUSIC_ARTWORK;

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
    setActivePresetId(null);
    setManualTitle(null);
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
    void audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  };

  const activateExternalTrack = (value: string, preset?: MusicPreset) => {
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
    setActivePresetId(preset?.id ?? null);
    setManualTitle(preset ? null : parsed.provider);
    setExternalTrack(
      preset ? { ...parsed, thumbnail: preset.thumbnail } : parsed,
    );
    if (parsed.kind === "audio" && audio) {
      audio.src = parsed.src;
      audio.volume = volume;
      void audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  };

  const playExternal = () => activateExternalTrack(externalUrl);
  const playPreset = (preset: MusicPreset) =>
    activateExternalTrack(preset.url, preset);

  const jumpPreset = (direction: -1 | 1) => {
    const current = NIGHT_MUSIC_PRESETS.findIndex(
      (preset) => preset.id === activePresetId,
    );
    const next =
      current < 0
        ? direction > 0
          ? 0
          : NIGHT_MUSIC_PRESETS.length - 1
        : (current + direction + NIGHT_MUSIC_PRESETS.length) %
          NIGHT_MUSIC_PRESETS.length;
    playPreset(NIGHT_MUSIC_PRESETS[next]!);
  };

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio || (!trackName && externalTrack?.kind !== "audio")) return;
    if (audio.paused) {
      void audio
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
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
    setActivePresetId(null);
    setManualTitle(null);
    setPlaying(false);
    setOpen(false);
  };

  return (
    <>
      <audio ref={audioRef} onEnded={() => jumpPreset(1)} preload="metadata" />

      {active && !open ? (
        <aside
          className="fixed inset-x-3 z-[45] mx-auto flex max-w-xl items-center gap-2 rounded-2xl border border-[#d6b06b] bg-[#171225]/95 p-2 text-white shadow-[0_14px_36px_rgba(24,12,25,.3)] backdrop-blur"
          style={{ bottom: "calc(5.8rem + env(safe-area-inset-bottom))" }}
          aria-label={
            lang === "ar" ? "مشغّل الموسيقى المصغّر" : "Mini music player"
          }
        >
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2 text-start"
          >
            <Artwork
              src={activeThumbnail}
              className="size-12 shrink-0 rounded-xl border border-white/15 object-cover"
            />
            <span className="min-w-0">
              <span className="block truncate text-xs font-bold">
                {displayTitle}
              </span>
              <span className="mt-0.5 block text-[10px] text-white/65">
                {lang === "ar"
                  ? "شغّالة أثناء اللعب"
                  : "Playing across the game"}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => jumpPreset(-1)}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10"
            aria-label={lang === "ar" ? "السابق" : "Previous"}
          >
            <SkipBack className="size-4" />
          </button>
          {trackName || externalTrack?.kind === "audio" ? (
            <button
              type="button"
              onClick={togglePlayback}
              className="grid size-9 shrink-0 place-items-center rounded-full bg-primary"
              aria-label={
                playing
                  ? lang === "ar"
                    ? "إيقاف مؤقت"
                    : "Pause"
                  : lang === "ar"
                    ? "تشغيل"
                    : "Play"
              }
            >
              {playing ? (
                <Pause className="size-4" />
              ) : (
                <Play className="size-4" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => jumpPreset(1)}
            className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10"
            aria-label={lang === "ar" ? "التالي" : "Next"}
          >
            <SkipForward className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="hidden size-9 shrink-0 place-items-center rounded-full bg-white/10 sm:grid"
            aria-label={lang === "ar" ? "تكبير المشغّل" : "Expand player"}
          >
            <Maximize2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={stop}
            className="grid size-9 shrink-0 place-items-center rounded-full text-white/70"
            aria-label={lang === "ar" ? "إيقاف الموسيقى" : "Stop music"}
          >
            <X className="size-4" />
          </button>
        </aside>
      ) : null}

      <div
        className={cn(
          "fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 p-3 transition-opacity sm:items-center",
          open
            ? "visible opacity-100"
            : "invisible pointer-events-none opacity-0",
        )}
        aria-hidden={!open}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="night-music-title"
          className="surface-card max-h-[92vh] w-full max-w-3xl animate-rise space-y-5 overflow-y-auto rounded-3xl p-4 sm:p-6"
        >
          <header className="flex items-start gap-3">
            <Artwork
              src="/assets/illustrations/music.webp"
              className="h-20 w-24 shrink-0 rounded-2xl object-cover sm:h-24 sm:w-28"
            />
            <div className="min-w-0 flex-1">
              <h2 id="night-music-title" className="text-h2">
                {lang === "ar" ? "موسيقى الليلة" : "Night music"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {lang === "ar"
                  ? "اختاروا من 18 قائمة ومكس جريء، وصغّروا المشغّل عشان الموسيقى تكمل أثناء اللعب."
                  : "Choose from 18 bold playlists and mixes, then minimize the player while the game continues."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground"
              aria-label={lang === "ar" ? "تصغير المشغّل" : "Minimize player"}
            >
              <Minimize2 className="size-5" />
            </button>
          </header>

          {active ? (
            <div className="flex items-center gap-3 rounded-2xl border border-[#d6b06b]/70 bg-[#171225] p-3 text-white">
              <Artwork
                src={activeThumbnail}
                className="size-16 shrink-0 rounded-xl border border-white/15 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{displayTitle}</p>
                <p className="mt-1 text-[11px] text-white/65">
                  {externalTrack?.provider ||
                    (lang === "ar" ? "من الجهاز" : "From device")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => jumpPreset(-1)}
                className="grid size-10 place-items-center rounded-full bg-white/10"
                aria-label={lang === "ar" ? "السابق" : "Previous"}
              >
                <SkipBack className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => jumpPreset(1)}
                className="grid size-10 place-items-center rounded-full bg-primary"
                aria-label={lang === "ar" ? "التالي" : "Next"}
              >
                <SkipForward className="size-5" />
              </button>
            </div>
          ) : null}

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

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Music2 className="size-4 text-primary" />
                <h3 className="text-sm font-bold">
                  {lang === "ar"
                    ? "قوائم مختارة داخل التطبيق"
                    : "Curated in-app playlists"}
                </h3>
              </div>
              <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary">
                18
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {NIGHT_MUSIC_PRESETS.map((preset) => {
                const selected =
                  activePresetId === preset.id && Boolean(externalTrack);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => playPreset(preset)}
                    className={cn(
                      "flex min-h-20 items-center gap-3 overflow-hidden rounded-2xl border p-2 text-start transition-colors press",
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border bg-surface-strong",
                    )}
                  >
                    <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-[#171225]">
                      <Artwork
                        src={preset.thumbnail}
                        className="size-full object-cover"
                      />
                      <span className="absolute inset-0 grid place-items-center bg-black/20 text-white">
                        <Play className="size-5 fill-current" />
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">
                        {lang === "ar" ? preset.titleAr : preset.titleEn}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {lang === "ar" ? preset.detailAr : preset.detailEn}
                      </span>
                      <span className="mt-1 block text-[10px] font-semibold text-primary">
                        {preset.provider}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-border bg-surface-strong p-4">
            <label
              htmlFor="external-music-url"
              className="flex items-center gap-2 text-sm font-bold"
            >
              <Link2 className="size-4 text-primary" />
              {lang === "ar"
                ? "رابط أغنية أو قائمة تانية"
                : "Another song or playlist link"}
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
            {externalError ? (
              <p className="text-xs text-destructive">{externalError}</p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <a
                href="https://www.youtube.com/results?search_query=sensual+romantic+intimate+playlist"
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border text-xs font-bold text-primary"
              >
                <ExternalLink className="size-4" />
                {lang === "ar" ? "مزيد من YouTube" : "More on YouTube"}
              </a>
              <a
                href="https://open.spotify.com/search/sensual%20romantic%20intimate"
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border text-xs font-bold text-primary"
              >
                <ExternalLink className="size-4" />
                {lang === "ar" ? "مزيد من Spotify" : "More on Spotify"}
              </a>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "التشغيل بيتم من المشغّل الرسمي. بعض قوائم Spotify قد تحتاج ضغطة تشغيل أو تسجيل دخول أول مرة."
                : "Playback uses the official provider player. Some Spotify playlists may need an initial play tap or sign-in."}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">
              {lang === "ar" ? "أو من الجهاز" : "or from device"}
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-secondary px-5 font-semibold text-secondary-foreground press active:press-active">
            <Upload className="size-5" />
            {trackName
              ? lang === "ar"
                ? "اختيار ملف آخر"
                : "Choose another file"
              : lang === "ar"
                ? "اختيار ملف صوتي"
                : "Choose audio file"}
            <input
              type="file"
              accept="audio/*"
              className="sr-only"
              onChange={(event) => chooseTrack(event.target.files?.[0])}
            />
          </label>

          {trackName || externalTrack?.kind === "audio" ? (
            <div className="space-y-4 rounded-2xl border border-border bg-surface-strong p-4">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={togglePlayback}
                  className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-elegant"
                  aria-label={
                    playing
                      ? lang === "ar"
                        ? "إيقاف مؤقت"
                        : "Pause"
                      : lang === "ar"
                        ? "تشغيل"
                        : "Play"
                  }
                >
                  {playing ? (
                    <Pause className="size-6" />
                  ) : (
                    <Play className="size-6" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={stop}
                  className="flex size-12 items-center justify-center rounded-full border border-border bg-surface text-destructive"
                  aria-label={
                    lang === "ar"
                      ? "إيقاف وإزالة المقطع"
                      : "Stop and remove track"
                  }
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
            </div>
          ) : null}

          {active ? (
            <button
              type="button"
              onClick={stop}
              className="w-full text-xs font-semibold text-destructive"
            >
              {lang === "ar"
                ? "إيقاف الموسيقى وإزالة المصدر"
                : "Stop music and remove source"}
            </button>
          ) : null}
        </section>
      </div>
    </>
  );
}
