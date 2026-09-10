import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const expect = (source, needle, message) => {
  if (!source.includes(needle)) throw new Error(message);
};

const home = read("src/routes/index.tsx");
const night = read("src/routes/night.index.tsx");
const director = read("src/components/afterhours/director.tsx");
const nav = read("src/components/afterhours/nav.tsx");
const music = read("src/components/afterhours/nightMusicPlayer.tsx");

expect(home, 'hasSession ? "/night" : hasPlayers ? "/night/setup" : "/setup"', "all-games tile must route into the playable night flow");
if (home.includes('title={lang === "ar" ? "كل الألعاب"') && home.includes('onClick={() => navigate({ to: "/deck" })}')) {
  throw new Error("all-games tile must not open the private card deck");
}
expect(home, "/assets/brand/after-hours-couple-sticker-v2.webp", "the header must use the approved couple sticker logo");
if (!fs.existsSync("public/assets/brand/after-hours-couple-sticker-v2.webp")) throw new Error("the approved sticker asset must ship with the app");

const fullIllustrations = [
  "night-hub.webp",
  "lucky-wheel.webp",
  "ludo-couple.webp",
  "know-me.webp",
  "dare.webp",
  "card-deck.webp",
  "secret-games.webp",
  "music.webp",
  "privacy.webp",
];
for (const asset of fullIllustrations) {
  const path = `public/assets/illustrations/${asset}`;
  if (!fs.existsSync(path)) throw new Error(`full sticker illustration must ship with the app: ${asset}`);
  if (fs.statSync(path).size < 10_000) throw new Error(`illustration asset is unexpectedly small: ${asset}`);
}

expect(home, 'illustration="/assets/illustrations/card-deck.webp"', "dashboard cards must reference full illustrations directly");
expect(home, "absolute inset-x-0 top-0 flex h-32", "dashboard illustrations must fill a wide scene inside each card");
expect(home, 'src={illustration}', "dashboard cards must render their illustration scene");
if (home.includes("/assets/stickers/") || home.includes("StickerIcon")) {
  throw new Error("the dashboard must not fall back to the old small sticker-icon system");
}

expect(night, "const coreGames:", "game hub needs its illustrated core-game collection");
expect(night, 'illustration: "/assets/illustrations/lucky-wheel.webp"', "wheel needs a full illustration");
expect(night, 'illustration: "/assets/illustrations/ludo-couple.webp"', "Ludo needs a full illustration");
expect(night, 'illustration: "/assets/illustrations/know-me.webp"', "Know Me needs a full illustration");
expect(night, 'illustration: "/assets/illustrations/dare.webp"', "Dare needs a full illustration");
expect(night, "allGames.map", "core and shared games must use one unified card collection");
expect(night, "aspect-[16/9] overflow-hidden", "every game scene must use the same responsive wide-artwork ratio");
expect(director, "DIRECTOR_GAME_ILLUSTRATION", "director reveals must use full game illustrations");
expect(director, "h-52 overflow-hidden", "director reveal artwork must be a full scene");
expect(music, 'src="/assets/illustrations/music.webp"', "music player needs its full illustration header");
expect(home, "<BottomNavigation />", "local and account dashboards need primary navigation");

expect(nav, 'to: "/night"', "bottom navigation needs a games destination");
expect(nav, 'isGames && "-mt-7"', "games navigation must be larger and raised");
expect(nav, 'lang === "ar" ? "الألعاب"', "central navigation must be clearly labelled games");

expect(music, "youtube-nocookie.com/embed", "music player must support official YouTube embeds");
expect(music, "open.spotify.com/embed", "music player must support Spotify embeds");
expect(music, "w.soundcloud.com/player", "music player must support SoundCloud embeds");
expect(music, "URL.createObjectURL(file)", "local audio must remain supported without upload");
expect(music, "NIGHT_MUSIC_PRESETS", "music player must offer curated in-app presets");
expect(music, "playPreset", "curated presets must start inside the player");
expect(music, "قوائم مختارة داخل التطبيق", "curated preset section must be labelled in Arabic");
if (music.includes("localStorage") || music.includes("sessionStorage")) {
  throw new Error("music source or listening history must not be persisted");
}

console.log("Game routing, full sticker illustrations, navigation, and music QA passed.");
