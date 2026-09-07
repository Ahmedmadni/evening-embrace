import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SOURCE_ROOTS = [
  "src/routes",
  "src/components/afterhours",
  "src/lib/game",
  "src/lib/i18n.tsx",
];

function sourceFiles(entry) {
  const absolute = path.join(ROOT, entry);
  const stat = fs.statSync(absolute);
  if (stat.isFile()) return [absolute];
  return fs.readdirSync(absolute, { withFileTypes: true }).flatMap((item) => {
    const child = path.join(absolute, item.name);
    return item.isDirectory()
      ? sourceFiles(path.relative(ROOT, child))
      : /\.(ts|tsx)$/.test(item.name)
        ? [child]
        : [];
  });
}

const pictograph = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
const allowedSemanticSymbols = new Set(["✓"]);
const violations = [];

for (const file of SOURCE_ROOTS.flatMap(sourceFiles)) {
  if (file.endsWith(path.join("afterhours", "appIcon.tsx"))) continue;
  const source = fs.readFileSync(file, "utf8");
  const glyphs = [...source.matchAll(pictograph)]
    .map((match) => match[0])
    .filter((glyph) => !allowedSemanticSymbols.has(glyph));
  if (glyphs.length) {
    violations.push(`${path.relative(ROOT, file)}: ${[...new Set(glyphs)].join(" ")}`);
  }
}

if (violations.length) {
  throw new Error(`Decorative emoji remain outside the legacy compatibility map:\n${violations.join("\n")}`);
}

const i18n = fs.readFileSync(path.join(ROOT, "src/lib/i18n.tsx"), "utf8");
const englishStart = i18n.indexOf("export const EN");
if (englishStart < 0) throw new Error("Could not isolate the Arabic translation block.");
const ar = i18n.slice(0, englishStart);
const untranslated = [
  "Just You Two",
  "Romantic",
  "Game Night",
  "Game Engine",
  "Love Points",
  "Scratch Tokens",
  "Command Tokens",
  "Fire Tokens",
  "Couple Board",
  "Know Me",
  "Scratch Night",
  "Dare Battle",
  "Lucky Night",
  "Command Mode",
  "Command Complete",
  "Final Reward Pool",
].filter((term) => ar.includes(term));
if (untranslated.length) {
  throw new Error(`English UI terms remain in Arabic translations: ${untranslated.join(", ")}`);
}

const appIcon = fs.readFileSync(path.join(ROOT, "src/components/afterhours/appIcon.tsx"), "utf8");
if (!appIcon.includes("LEGACY_GLYPH_TO_ICON") || !appIcon.includes("Icons.Moon")) {
  throw new Error("Legacy saved avatar glyphs must retain a safe vector-icon fallback.");
}

const game = fs.readFileSync(path.join(ROOT, "src/components/afterhours/game.tsx"), "utf8");
if (!game.includes("name={player.emoji}")) {
  throw new Error("Saved player avatars must render through AppIcon.");
}

console.log("Arabic/vector icon QA passed.");
