import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * SCRATCH NIGHT — the scratch gesture itself.
 * Deliberately knows nothing about decks, rounds, or tokens: it takes an
 * image URL and reports a 0..1 "scratched" progress upward. All game logic
 * (threshold, reveal, redraw, persistence) lives in scratchRound.ts / the
 * route — this component is pure interaction + rendering.
 */

const SAMPLE_SIZE = 32; // downsample target for progress estimation
const SAMPLE_THROTTLE_MS = 150;
const MIN_BRUSH = 18;
const MAX_BRUSH = 26;

function paintCover(ctx: CanvasRenderingContext2D, w: number, h: number, label: string) {
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, "#e7c98f");
  gradient.addColorStop(0.35, "#c79a5c");
  gradient.addColorStop(0.55, "#3a1620");
  gradient.addColorStop(0.75, "#c79a5c");
  gradient.addColorStop(1, "#f0dcae");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);

  // Brushed-metal streaks.
  ctx.globalAlpha = 0.12;
  ctx.strokeStyle = "#2a0f18";
  for (let i = 0; i < 24; i++) {
    const y = (i / 24) * h + (i % 2 === 0 ? 2 : -2);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Abstract intertwined monogram (two arcs), centered.
  ctx.strokeStyle = "rgba(58,22,32,0.55)";
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.012);
  const cx = w / 2;
  const cy = h / 2 - Math.min(w, h) * 0.08;
  const r = Math.min(w, h) * 0.14;
  ctx.beginPath();
  ctx.arc(cx - r * 0.4, cy, r, 0.3, Math.PI * 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + r * 0.4, cy, r, Math.PI * 1.3, Math.PI * 0.4);
  ctx.stroke();

  ctx.fillStyle = "rgba(42,15,24,0.75)";
  const fontSize = Math.max(12, Math.min(w, h) * 0.06);
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx, cy + r + fontSize * 1.4);
}

export interface ScratchCardHandle {
  forceReveal: () => void;
}

export function ScratchCard({
  imageUrl,
  cardNumber,
  revealed,
  reduceMotion,
  onProgress,
  onImageError,
  onFallbackReveal,
}: {
  imageUrl: string;
  cardNumber: number;
  /** True once the domain round already says "revealed" — skip/fade the canvas. */
  revealed: boolean;
  reduceMotion: boolean;
  onProgress: (progress: number) => void;
  onImageError: () => void;
  /** Accessibility / canvas-unsupported escape hatch. */
  onFallbackReveal: () => void;
}) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastSampleAtRef = useRef(0);
  const rectRef = useRef({ w: 0, h: 0 });
  const [canvasSupported, setCanvasSupported] = useState(true);
  const [showFullImage, setShowFullImage] = useState(revealed);

  // Set up / resize the canvas and paint the cover. Skipped entirely once
  // the round is already revealed (nothing to scratch).
  useEffect(() => {
    if (revealed) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      setCanvasSupported(false);
      return;
    }
    ctxRef.current = ctx;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.max(1, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rectRef.current = { w: rect.width, h: rect.height };
      paintCover(ctx, rect.width, rect.height, t("scratch_cover_label"));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealed]);

  const brushRadius = () => {
    const { w } = rectRef.current;
    return Math.max(MIN_BRUSH, Math.min(MAX_BRUSH, w * 0.08)) / 2;
  };

  const eraseAt = (x: number, y: number) => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, brushRadius(), 0, Math.PI * 2);
    ctx.fill();
  };

  const eraseLine = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const step = Math.max(2, brushRadius() * 0.5);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 0; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const y = from.y + ((to.y - from.y) * i) / steps;
      eraseAt(x, y);
    }
  };

  const sampleProgress = (force = false) => {
    const now = performance.now();
    if (!force && now - lastSampleAtRef.current < SAMPLE_THROTTLE_MS) return;
    lastSampleAtRef.current = now;
    const canvas = canvasRef.current;
    const ctx = ctxRef.current;
    if (!canvas || !ctx) return;
    // Downsample onto a tiny offscreen canvas — cheap, DPR-independent.
    const off = document.createElement("canvas");
    off.width = SAMPLE_SIZE;
    off.height = SAMPLE_SIZE;
    const offCtx = off.getContext("2d");
    if (!offCtx) return;
    offCtx.drawImage(canvas, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    const data = offCtx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
    let transparent = 0;
    const total = SAMPLE_SIZE * SAMPLE_SIZE;
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 255) < 40) transparent++;
    }
    onProgress(transparent / total);
  };

  const pointFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (revealed) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = pointFromEvent(e);
    lastPointRef.current = p;
    eraseAt(p.x, p.y);
    sampleProgress(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || revealed) return;
    const p = pointFromEvent(e);
    const last = lastPointRef.current ?? p;
    eraseLine(last, p);
    lastPointRef.current = p;
    sampleProgress(false);
  };

  const endStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    sampleProgress(true);
  };

  // Fade the canvas away once the round transitions to "revealed".
  useEffect(() => {
    if (!revealed) return;
    if (reduceMotion) {
      setShowFullImage(true);
      return;
    }
    const timer = setTimeout(() => setShowFullImage(true), 380);
    return () => clearTimeout(timer);
  }, [revealed, reduceMotion]);

  return (
    <div
      ref={containerRef}
      className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-[color:color-mix(in_oklab,var(--champagne)_45%,transparent)] bg-black/30"
    >
      <img
        src={imageUrl}
        alt={`${t("position_revealed_alt")} #${cardNumber}`}
        loading="eager"
        onError={onImageError}
        className="absolute inset-0 h-full w-full object-contain"
      />

      {!showFullImage && canvasSupported ? (
        <canvas
          ref={canvasRef}
          role="button"
          tabIndex={0}
          aria-label={t("scratch_card_aria")}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onPointerLeave={endStroke}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onFallbackReveal();
            }
          }}
          className={cn(
            "absolute inset-0 h-full w-full cursor-pointer touch-none outline-none",
            revealed && !reduceMotion && "opacity-0 transition-opacity duration-500",
          )}
        />
      ) : null}

      {!canvasSupported && !showFullImage ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 p-4 text-center">
          <p className="text-sm font-semibold text-champagne">{t("scratch_unsupported")}</p>
          <button
            type="button"
            onClick={onFallbackReveal}
            className="min-h-11 rounded-full bg-gold px-5 text-sm font-bold text-primary-foreground press"
          >
            {t("scratch_reveal_fallback")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
