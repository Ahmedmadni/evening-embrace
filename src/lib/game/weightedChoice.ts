/** Generic crypto-backed weighted choice used by surprise/reward mechanics. */
export interface WeightedItem {
  weight: number;
}

function randomFloat(): number {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 0) / 4294967296;
  }
  return Math.random();
}

export function pickWeighted<T extends WeightedItem>(items: readonly T[]): T | null {
  if (items.length === 0) return null;
  const total = items.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
  if (total <= 0) return items[0] ?? null;
  let roll = randomFloat() * total;
  for (const item of items) {
    roll -= Math.max(0, item.weight);
    if (roll <= 0) return item;
  }
  return items[items.length - 1] ?? null;
}

export function pickUniform<T>(items: readonly T[]): T | null {
  if (items.length === 0) return null;
  const index = Math.min(Math.floor(randomFloat() * items.length), items.length - 1);
  return items[index] ?? null;
}
