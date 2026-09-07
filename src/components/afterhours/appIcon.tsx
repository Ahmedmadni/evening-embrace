import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";

const LEGACY_GLYPH_TO_ICON: Record<string, string> = {
  "🌙": "Moon",
  "🥂": "GlassWater",
  "🖤": "Heart",
  "🌹": "Flower2",
  "🔥": "Flame",
  "✨": "Sparkles",
  "🎴": "Layers3",
  "👑": "Crown",
  "💫": "Orbit",
  "🍷": "Wine",
  "💎": "Gem",
  "⭐": "Star",
  "🎵": "Music2",
  "☀️": "Sun",
  "🔐": "LockKeyhole",
  "🔒": "LockKeyhole",
  "🔓": "Unlock",
  "🎲": "Dices",
  "🧠": "Brain",
  "🤔": "CircleHelp",
  "🎰": "CircleDashed",
  "💌": "MailHeart",
  "✅": "Check",
  "❤️": "Heart",
  "❤": "Heart",
  "♥": "Heart",
  "✦": "Sparkles",
  "🎯": "Target",
};

export function iconForName(value: string | null | undefined): LucideIcon {
  const name = value ? LEGACY_GLYPH_TO_ICON[value] ?? value : "Moon";
  return (Icons as unknown as Record<string, LucideIcon>)[name] ?? Icons.Moon;
}

export function AppIcon({
  name,
  className = "size-5",
  strokeWidth = 2,
}: {
  name: string | null | undefined;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = iconForName(name);
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden />;
}
