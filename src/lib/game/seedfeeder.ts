/**
 * Seedfeeder illustrations (Wikimedia Commons), PD-self / CC0 files only,
 * verified per file 2026-12-17. CC BY-SA Seedfeeder files were not imported.
 * These are complete illustrated characters (embedded PNG artwork), restored
 * 2026-12-18 after the stick-figure pose-catalog removal: only the 155
 * line-only pose-catalog SVGs stay deleted.
 */
export interface SeedfeederEntry {
  id: number;
  titleEn: string;
  level: "Safe" | "Be careful" | "Dangerous";
  tags: string[];
  imageUrl: string;
  licence: string;
}

export const SEEDFEEDER_POSITIONS: SeedfeederEntry[] = (
  [
    [980, "Anal-oral", "Be careful", "Public domain"],
    [981, "Deep throat", "Be careful", "Public domain"],
    [982, "Fellatio", "Safe", "Public domain"],
    [983, "Mammary intercourse", "Safe", "Public domain"],
    [984, "Pegging", "Be careful", "Public domain"],
    [985, "Spooning ball", "Safe", "Public domain"],
    [986, "Frottage", "Safe", "CC0"],
  ] as Array<[number, string, SeedfeederEntry["level"], string]>
).map(([id, titleEn, level, licence]) => ({
  id,
  titleEn,
  level,
  licence,
  tags: ["seedfeeder", licence],
  imageUrl: `/assets/seedfeeder/${id}.svg`,
}));

export const SEEDFEEDER_BY_ID = new Map(SEEDFEEDER_POSITIONS.map((e) => [e.id, e]));
