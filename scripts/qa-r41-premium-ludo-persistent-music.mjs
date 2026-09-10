import fs from "node:fs";

const read = (file) => fs.readFileSync(file, "utf8");
const expect = (condition, message) => {
  if (!condition) throw new Error(`FAIL: ${message}`);
  console.log(`PASS: ${message}`);
};

const ludo = read("src/components/afterhours/ludoBoard.tsx");
const music = read("src/components/afterhours/nightMusicPlayer.tsx");
const root = read("src/routes/__root.tsx");

const presetRows = music.match(/provider: "(?:YouTube|Spotify)"/g) ?? [];
expect(
  presetRows.length >= 18,
  "music catalog includes at least 18 curated YouTube and Spotify choices",
);
expect(
  music.includes("youtubeArtwork") && music.includes("activeThumbnail"),
  "catalog and mini player render track artwork",
);
expect(
  music.includes("SkipBack") && music.includes("SkipForward"),
  "expanded and minimized players offer previous and next controls",
);
expect(
  music.includes("Minimize2") && music.includes("مشغّل الموسيقى المصغّر"),
  "music player has an explicit minimized mode",
);
expect(
  music.includes('? "visible opacity-100"') &&
    music.includes(': "invisible pointer-events-none opacity-0"'),
  "minimizing keeps the embedded player mounted instead of destroying playback",
);
expect(
  root.includes("<NightMusicPlayer />") && root.includes("<Outlet />"),
  "one global player persists while routes and games change",
);
expect(
  !music.includes("localStorage") && !music.includes("sessionStorage"),
  "music choices and listening history remain private and unpersisted",
);

expect(
  ludo.includes("CELL_PERCENT = 100 / 15") && ludo.includes("cellStyle(cell)"),
  "premium board preserves the exact flat 15x15 geometry",
);
expect(
  ludo.includes("linear-gradient(145deg, #f5d993") &&
    ludo.includes("shadow-[inset_0_0_0_2px_#e7c77f]"),
  "board has a layered gold and ivory premium frame",
);
expect(
  ludo.includes('className="absolute border border-[#684726]"'),
  "track cells retain clear, consistent borders",
);
expect(
  ludo.includes("SAFE_TILES.map") && ludo.includes("QUICK_REWARD_STEPS.map"),
  "safe and reward markers remain tied to exact cells",
);
const counter = ludo.slice(
  ludo.indexOf("function LudoCounter"),
  ludo.indexOf("function Yard"),
);
expect(
  counter.includes("rounded-full") &&
    !counter.includes("gradient") &&
    !counter.includes("shadow"),
  "playing pieces stay flat and circular despite the richer board finish",
);

console.log("R41 premium Ludo board and persistent music player QA passed.");
