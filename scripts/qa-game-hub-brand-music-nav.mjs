import fs from "node:fs";

const read = (path) => fs.readFileSync(path, "utf8");
const expect = (source, needle, message) => {
  if (!source.includes(needle)) throw new Error(message);
};

const home = read("src/routes/index.tsx");
const nav = read("src/components/afterhours/nav.tsx");
const music = read("src/components/afterhours/nightMusicPlayer.tsx");

expect(home, 'hasSession ? "/night" : hasPlayers ? "/night/setup" : "/setup"', "all-games tile must route into the playable night flow");
if (home.includes('title={lang === "ar" ? "كل الألعاب"') && home.includes('onClick={() => navigate({ to: "/deck" })}')) {
  throw new Error("all-games tile must not open the private card deck");
}
expect(home, "/assets/brand/after-hours-couple-sticker-v2.webp", "the header must use the approved couple sticker logo");
if (!fs.existsSync("public/assets/brand/after-hours-couple-sticker-v2.webp")) throw new Error("the approved sticker asset must ship with the app");
expect(home, "/assets/stickers/positions.svg", "the gallery needs a position-specific sticker");
expect(home, "absolute start-1/2 top-0", "dashboard stickers must be centered and overlap the card edge");
expect(home, "<BottomNavigation />", "local and account dashboards need primary navigation");

expect(nav, 'to: "/night"', "bottom navigation needs a games destination");
expect(nav, "isGames && \"-mt-7", "games navigation must be larger and raised");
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

console.log("Game routing, brand, dashboard, navigation, and music QA passed.");
