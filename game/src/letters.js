// The letter bag: values and how often each letter is dealt, in the spirit of
// classic tile games, tuned so vowels show up often enough to keep words
// spellable. `drawLetter` is the only way the rack gets a new tile.
import { pick } from './random.js';

// Letter values: common letters are cheap, rare letters pay.
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};

// How many of each letter sit in the bag: vowels are plentiful, Q/Z/X rare.
const BAG = [
  ['A', 9], ['B', 2], ['C', 2], ['D', 4], ['E', 12], ['F', 2], ['G', 3],
  ['H', 2], ['I', 9], ['J', 1], ['K', 1], ['L', 4], ['M', 2], ['N', 6],
  ['O', 8], ['P', 2], ['Q', 1], ['R', 6], ['S', 4], ['T', 6], ['U', 4],
  ['V', 2], ['W', 2], ['X', 1], ['Y', 2], ['Z', 1],
];

const FLAT_BAG = [];
for (const [letter, count] of BAG) {
  for (let i = 0; i < count; i += 1) FLAT_BAG.push(letter);
}

/** A fresh tile: its letter, its value, and no ember yet. */
export function drawLetter(random) {
  const letter = pick(random, FLAT_BAG);
  return { letter, value: LETTER_VALUES[letter], ember: false, emberLeft: 0, id: 0 };
}

/**
 * Count how many of each letter a rack holds, so a word can be checked
 * against the rack without mutating it.
 */
export function rackCounts(tiles) {
  const counts = {};
  for (const tile of tiles) counts[tile.letter] = (counts[tile.letter] ?? 0) + 1;
  return counts;
}

/** True when every letter of `word` is available in `tiles`, once each. */
export function canSpell(word, tiles) {
  const counts = rackCounts(tiles);
  for (const letter of word) {
    if (!counts[letter]) return false;
    counts[letter] -= 1;
  }
  return true;
}

/**
 * Remove the tiles that spell `word` from `tiles` (first match per letter)
 * and return the removed tiles in word order.
 */
export function takeTiles(word, tiles) {
  const used = [];
  const rest = [...tiles];
  for (const letter of word) {
    const index = rest.findIndex((tile) => tile.letter === letter);
    used.push(rest.splice(index, 1)[0]);
  }
  return { used, rest };
}
