// Chainspell — tunables for the whole game. One place to balance the loop:
// a 90-second round, a score target per level, and a chain that pays more
// the longer it runs.
export const ROUND_SECONDS = 90;
export const RACK_SIZE = 7;
export const MIN_WORD = 3;
export const EMBER_EVERY_SECONDS = 9;
export const EMBER_LIFETIME_SECONDS = 10;
export const BREAK_CHAIN_COST = 10;
export const REDRAW_COST = 15;
export const REDRAW_COOLDOWN_SECONDS = 5;

/** Score target to clear each level: the climb steepens, so a long chain alone stops carrying you. */
export function targetForLevel(level) {
  const n = level - 1;
  return 100 + 60 * n + 30 * n * n;
}

/** Bonus seconds for clearing a level: generous at first, thinner as you climb. */
export function levelBonusSeconds(level) {
  return Math.max(8, 22 - 2 * level);
}

/** Chain multiplier: the nth chained word in a row pays this much. */
export function chainMultiplier(chain) {
  if (chain <= 0) return 1;
  return 1 + 0.5 * Math.min(chain, 8);
}

/** Length bonus: long words pay extra on top of their letters. */
export function lengthBonus(wordLength) {
  if (wordLength >= 7) return 2;
  if (wordLength >= 5) return 1.5;
  return 1;
}

export const BEST_KEY = 'chainspell-best';
