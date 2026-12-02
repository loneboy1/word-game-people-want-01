// Chainspell's word finder: the longest word the rack can spell, honouring
// the chain when asked. The game itself uses it to keep the rack playable
// (never deal a rack with no chain word); the screenshot autopilot uses it
// to play. One shared solver, so the game and its screenshots agree on what
// is spellable.
import { MIN_WORD } from './config.js';
import { canSpell } from './letters.js';
import { WORDS } from './words.js';

export function findPlayableWord(state, respectChain) {
  let best = null;
  for (const word of WORDS) {
    if (word.length < MIN_WORD) continue;
    if (respectChain && state.requiredLetter && word[0] !== state.requiredLetter) continue;
    if (!canSpell(word.toUpperCase(), state.rack)) continue;
    if (best === null || word.length > best.length) best = word;
  }
  return best;
}
