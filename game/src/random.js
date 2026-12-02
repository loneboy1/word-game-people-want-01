// A tiny seeded random source, so a screenshot seed always deals the same
// rack and the same ember timing. Mulberry32: small, fast, deterministic.
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a random element of `items` using `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** Fisher-Yates shuffle, in place, driven by `random`. */
export function shuffle(random, items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}
