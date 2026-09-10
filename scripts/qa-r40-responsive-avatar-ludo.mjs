import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const expect = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const setup = read("src/routes/setup.tsx");
const profile = read("src/routes/profile.tsx");
const constants = read("src/lib/game/constants.ts");
const game = read("src/components/afterhours/game.tsx");
const base = read("src/components/afterhours/base.tsx");
const nav = read("src/components/afterhours/nav.tsx");
const home = read("src/routes/index.tsx");
const hub = read("src/routes/night.index.tsx");
const ludo = read("src/components/afterhours/ludoBoard.tsx");

for (const side of ["husband", "wife"]) {
  for (let index = 1; index <= 6; index += 1) {
    const file = `public/assets/avatars/${side}-${index}.webp`;
    expect(fs.existsSync(file) && fs.statSync(file).size > 15_000, `${side} avatar ${index} is a full WebP illustration`);
  }
}

expect(constants.includes("HUSBAND_AVATARS") && constants.includes("WIFE_AVATARS"), "setup exposes six sticker portraits per partner");
expect(setup.includes("UsersRound") && setup.includes("bg-accent") && setup.includes("الزوجة · النبيتي"), "couple setup uses the burgundy two-person step identity");
expect(profile.includes('<UsersRound className="size-4" />') && profile.includes("إعداد الزوجين"), "profile opens couple setup with the two-person icon");
expect(!setup.includes("IconTile") && setup.includes("avatarChoices") && setup.includes("object-cover"), "setup replaces icon tiles with selectable sticker portraits");
expect(game.includes('startsWith("/assets/avatars/")') && game.includes("<img"), "saved sticker choices render throughout player badges");

expect(base.includes("max-w-4xl") && !base.includes("max-w-md pb-28"), "general screen layout is no longer phone-width limited");
expect(nav.includes("max-w-4xl"), "bottom navigation follows the wider tablet and desktop shell");
expect(hub.includes('className="max-w-7xl"') && hub.includes("sm:grid-cols-2") && hub.includes("xl:grid-cols-3"), "game hub distributes cards into a responsive desktop grid");
expect(hub.includes("allGames.map") && !hub.includes("العب محليًا") && !hub.includes('lang === "ar" ? "العب"'), "old and local games share one fully clickable card treatment without play buttons");

const hero = "public/assets/illustrations/app-hero-responsive.webp";
expect(fs.existsSync(hero) && fs.statSync(hero).size > 100_000, "responsive hero illustration is shipped as a full WebP asset");
expect(home.includes("app-hero-responsive.webp") && hub.includes("app-hero-responsive.webp"), "the responsive hero is wired into home and game hub");

const counter = ludo.slice(ludo.indexOf("function LudoCounter"), ludo.indexOf("function Yard"));
expect(counter.includes("rounded-full") && counter.includes("size-[68%]"), "Ludo pieces are flat circles contained by their exact cells");
expect(!counter.includes("gradient") && !counter.includes("shadow"), "Ludo pieces have no raised pawn effects");
expect(ludo.includes("BOARD_CELLS.map") && !ludo.includes("couple-ludo-board.webp"), "Ludo board is a flat code-aligned 15x15 grid");
expect(ludo.includes("SAFE_TILES.map") && ludo.includes("QUICK_REWARD_STEPS.map") && ludo.includes("cellStyle(cell)"), "safe and reward icons share exact cell geometry with pieces");

console.log("R40 responsive layout, avatar stickers, hero, unified cards, and flat Ludo QA passed.");
