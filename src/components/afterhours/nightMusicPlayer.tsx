import { Music2, Pause, Play, Square, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";

export const OPEN_NIGHT_MUSIC_EVENT = "after-hours:open-music";

export function NightMusicPlayer() {
  const { lang } = useI18n();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [trackName, setTrackName] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.75);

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

  const chooseTrack = (file: File | undefined) => {
    if (!file) return;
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

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio || !trackName) return;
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
    setPlaying(false);
    setOpen(false);
  };

  return (
    <>
      <audio ref={audioRef} onEnded={() => setPlaying(false)} preload="metadata" />

      {trackName && !open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-24 end-4 z-40 flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-elegant press active:press-active"
          aria-label={lang === "ar" ? "فتح موسيقى الليلة" : "Open night music"}
        >
          <Music2 className="size-5" />
        </button>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/25 p-3" role="presentation">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="night-music-title"
            className="surface-card w-full max-w-md animate-rise space-y-5 rounded-3xl p-5"
          >
            <header className="flex items-start gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <Music2 className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="night-music-title" className="text-h2">
                  {lang === "ar" ? "موسيقى الليلة" : "Night music"}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {lang === "ar"
                    ? "اختاروا ملفًا صوتيًا من الجهاز. لا يتم رفعه أو حفظ اسمه أو سجل الاستماع."
                    : "Choose audio from this device. It is not uploaded, and its name or listening history is not saved."}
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

            <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-secondary px-5 font-semibold text-secondary-foreground press active:press-active">
              <Upload className="size-5" />
              {trackName
                ? lang === "ar"
                  ? "اختيار ملف آخر"
                  : "Choose another file"
                : lang === "ar"
                  ? "اختيار أغنية من الجهاز"
                  : "Choose audio from device"}
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(event) => chooseTrack(event.target.files?.[0])}
              />
            </label>

            {trackName ? (
              <>
                <div className="rounded-2xl border border-border bg-surface-strong p-4 text-center">
                  <p className="truncate text-sm font-bold" dir="auto">
                    {trackName}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {playing
                      ? lang === "ar"
                        ? "تعمل الآن على هذا الجهاز"
                        : "Playing on this device"
                      : lang === "ar"
                        ? "متوقفة مؤقتًا"
                        : "Paused"}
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
                    aria-label={lang === "ar" ? "إيقاف وحذف الملف من المشغّل" : "Stop and remove track"}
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
          </section>
        </div>
      ) : null}
    </>
  );
}
