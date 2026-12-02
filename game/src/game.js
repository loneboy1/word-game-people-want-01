// Chainspell's rules, as pure state: no DOM here, so the game logic can be
// stepped, tested and screenshotted without a browser. The loop:
//   spell a word from your rack -> it must start with the last letter of the
//   word before it (the chain) -> chained words grow a multiplier -> ember
//   tiles burn out, so use them fast -> reach the level target before the
//   timer ends to level up.
import {
  BREAK_CHAIN_COST,
  EMBER_EVERY_SECONDS,
  EMBER_LIFETIME_SECONDS,
  levelBonusSeconds,
  MIN_WORD,
  RACK_SIZE,
  REDRAW_COOLDOWN_SECONDS,
  REDRAW_COST,
  ROUND_SECONDS,
  chainMultiplier,
  lengthBonus,
  targetForLevel,
} from './config.js';
import { LETTER_VALUES, canSpell, drawLetter, takeTiles } from './letters.js';
import { findPlayableWord } from './solver.js';
import { WORDS } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const REJECT_SHORT = 'short';
export const REJECT_CHAIN = 'chain';
export const REJECT_DICT = 'dict';
export const REJECT_RACK = 'rack';

/** Why a submitted word was refused, in plain words for the player. */
export function rejectMessage(reason, requiredLetter) {
  if (reason === REJECT_SHORT) return `Too short — words need at least ${MIN_WORD} letters.`;
  if (reason === REJECT_CHAIN) return `The chain needs a word starting with ${requiredLetter.toUpperCase()}.`;
  if (reason === REJECT_DICT) return 'Not in the Chainspell dictionary.';
  if (reason === REJECT_RACK) return 'Those letters are not on your rack.';
  return 'That word does not work.';
}

let nextTileId = 1;

export function createGame(random) {
  const state = {
    random,
    screen: SCREEN_TITLE,
    rack: [],
    current: [],
    score: 0,
    level: 1,
    target: targetForLevel(1),
    timeLeft: ROUND_SECONDS,
    chain: 0,
    requiredLetter: null,
    lastWord: null,
    wordsPlayed: [],
    bestWord: null,
    bestWordScore: 0,
    longestChain: 0,
    emberTimer: EMBER_EVERY_SECONDS,
    redrawCooldown: 0,
    message: '',
    messageKind: '',
    lastGain: null,
    wordsThisLevel: 0,
  };
  return state;
}

function makeTile(letter) {
  const tile = { letter, value: LETTER_VALUES[letter], ember: false, emberLeft: 0, id: nextTileId };
  nextTileId += 1;
  return tile;
}

function dealTile(state) {
  const tile = drawLetter(state.random);
  tile.id = nextTileId;
  nextTileId += 1;
  return tile;
}

/**
 * Top the rack back up to full. After a word is played, the forge feeds the
 * chain: the first fresh tile is the letter the next word must start with,
 * so a chain is rarely starved of its opening letter.
 */
function refillRack(state, feedLetter) {
  let fed = false;
  while (state.rack.length < RACK_SIZE) {
    if (feedLetter && !fed) {
      state.rack.push(makeTile(feedLetter.toUpperCase()));
      fed = true;
    } else {
      state.rack.push(dealTile(state));
    }
  }
}

/**
 * Never hand the player a dead rack: while no word can continue the chain
 * (or, with no chain yet, no word at all), re-deal three tiles — keeping one
 * opening letter when a chain is running — until one can. Bounded, so a
 * pathological seed still ends; breaking a dead chain is free.
 */
function ensurePlayable(state) {
  const chained = state.requiredLetter !== null;
  for (let attempt = 0; attempt < 25; attempt += 1) {
    if (findPlayableWord(state, chained)) return;
    const opening = chained
      ? state.rack.findIndex((tile) => tile.letter === state.requiredLetter.toUpperCase())
      : -1;
    const swappable = state.rack
      .map((tile, index) => index)
      .filter((index) => index !== opening);
    for (let n = 0; n < 3 && swappable.length > 0; n += 1) {
      const pick = Math.floor(state.random() * swappable.length);
      const index = swappable.splice(pick, 1)[0];
      state.rack[index] = dealTile(state);
    }
  }
}

export function startGame(state) {
  state.screen = SCREEN_PLAY;
  state.rack = [];
  state.current = [];
  state.score = 0;
  state.level = 1;
  state.target = targetForLevel(1);
  state.timeLeft = ROUND_SECONDS;
  state.chain = 0;
  state.requiredLetter = null;
  state.lastWord = null;
  state.wordsPlayed = [];
  state.bestWord = null;
  state.bestWordScore = 0;
  state.longestChain = 0;
  state.emberTimer = EMBER_EVERY_SECONDS;
  state.redrawCooldown = 0;
  state.message = 'Spell any word to start the chain!';
  state.messageKind = 'info';
  state.lastGain = null;
  state.wordsThisLevel = 0;
  refillRack(state);
  ensurePlayable(state);
}

/** The word the player is building, as a string. */
export function currentWord(state) {
  return state.current.map((tile) => tile.letter).join('');
}

/** Score a word before multipliers: letter values, ember tiles double. */
export function baseScore(tiles) {
  let total = 0;
  for (const tile of tiles) total += tile.ember ? tile.value * 2 : tile.value;
  return total;
}

/** Check a word against every rule, in the order the player should hear. */
export function validateWord(state, word) {
  if (word.length < MIN_WORD) return REJECT_SHORT;
  if (state.requiredLetter && word[0].toLowerCase() !== state.requiredLetter) return REJECT_CHAIN;
  if (!WORDS.has(word.toLowerCase())) return REJECT_DICT;
  if (!canSpell(word, state.rack)) return REJECT_RACK;
  return null;
}

/**
 * Submit the word the player built. Returns the points gained, or null with
 * the rejection reason set on the state.
 */
export function submitWord(state) {
  const word = currentWord(state);
  const reason = validateWord(state, word);
  if (reason) {
    state.message = rejectMessage(reason, state.requiredLetter ?? '');
    state.messageKind = 'bad';
    state.lastGain = null;
    return null;
  }
  const tiles = [...state.current];
  const base = baseScore(tiles);
  const chained = state.requiredLetter !== null;
  const chainBefore = state.chain;
  const mult = chainMultiplier(chained ? chainBefore + 1 : 0) * lengthBonus(word.length);
  const gained = Math.round(base * mult);
  state.score += gained;
  state.chain = chained ? chainBefore + 1 : 0;
  state.longestChain = Math.max(state.longestChain, state.chain);
  state.lastWord = word;
  state.requiredLetter = word[word.length - 1].toLowerCase();
  state.wordsPlayed.push({ word, gained, chain: state.chain });
  state.wordsThisLevel += 1;
  if (gained > state.bestWordScore) {
    state.bestWordScore = gained;
    state.bestWord = word;
  }
  const { rest } = takeTiles(word, state.rack);
  state.rack = rest;
  state.current = [];
  refillRack(state, state.requiredLetter);
  ensurePlayable(state);
  state.lastGain = { word, gained, mult, base };
  const emberNote = tiles.some((t) => t.ember) ? ' Ember bonus!' : '';
  state.message = `${word.toUpperCase()} +${gained} points.${emberNote}`;
  state.messageKind = 'good';
  if (state.score >= state.target) levelUp(state);
  return gained;
}

/** The target is met: next level, more time, a harder target. */
export function levelUp(state) {
  state.level += 1;
  const bonus = levelBonusSeconds(state.level);
  state.timeLeft += bonus;
  state.target = targetForLevel(state.level);
  state.wordsThisLevel = 0;
  state.message = `Level ${state.level}! +${bonus}s — new target ${state.target}.`;
  state.messageKind = 'good';
}

/** Break the chain on purpose: pay points, start fresh with any letter. Free
 * when the chain is genuinely dead — no word on the rack can continue it. */
export function breakChain(state) {
  if (state.screen !== SCREEN_PLAY || !state.requiredLetter) return false;
  const stuck = !findPlayableWord(state, true);
  const cost = stuck ? 0 : BREAK_CHAIN_COST;
  if (state.score < cost) {
    state.message = `Breaking the chain costs ${BREAK_CHAIN_COST} points.`;
    state.messageKind = 'bad';
    return false;
  }
  state.score -= cost;
  state.chain = 0;
  state.requiredLetter = null;
  state.lastWord = null;
  state.current = [];
  state.message = stuck
    ? 'No word could continue the chain — breaking it is free. Spell any word to start a new chain.'
    : `Chain broken (-${BREAK_CHAIN_COST}). Spell any word to start a new chain.`;
  state.messageKind = 'info';
  return true;
}

/** Throw the whole rack away for fresh letters. Costs points, has a cooldown. */
export function redrawRack(state) {
  if (state.screen !== SCREEN_PLAY) return false;
  if (state.redrawCooldown > 0) {
    state.message = `Fresh letters in ${Math.ceil(state.redrawCooldown)}s.`;
    state.messageKind = 'bad';
    return false;
  }
  const stuck = !findPlayableWord(state, false);
  const cost = stuck ? 0 : REDRAW_COST;
  if (state.score < cost) {
    state.message = `Fresh letters cost ${REDRAW_COST} points.`;
    state.messageKind = 'bad';
    return false;
  }
  state.score -= cost;
  state.rack = [];
  state.current = [];
  state.redrawCooldown = REDRAW_COOLDOWN_SECONDS;
  refillRack(state);
  ensurePlayable(state);
  state.message = stuck ? 'No word on the rack — fresh letters are free.' : `Fresh letters (-${REDRAW_COST}).`;
  state.messageKind = 'info';
  return true;
}

/** Reorder the rack so the eye finds a word faster. Free, always allowed. */
export function shuffleRack(state) {
  if (state.screen !== SCREEN_PLAY) return;
  const rack = [...state.rack];
  for (let i = rack.length - 1; i > 0; i -= 1) {
    const j = Math.floor(state.random() * (i + 1));
    [rack[i], rack[j]] = [rack[j], rack[i]];
  }
  state.rack = rack;
  state.current = [];
}

/** Light one random rack tile on ember: worth double until it burns out. */
function igniteEmber(state) {
  const plain = state.rack.filter((tile) => !tile.ember);
  if (plain.length === 0) return;
  const tile = plain[Math.floor(state.random() * plain.length)];
  tile.ember = true;
  tile.emberLeft = EMBER_LIFETIME_SECONDS;
}

/** Advance the clock by `dt` seconds: timer, embers, cooldowns. */
export function tick(state, dt) {
  if (state.screen !== SCREEN_PLAY) return;
  state.timeLeft -= dt;
  if (state.redrawCooldown > 0) state.redrawCooldown = Math.max(0, state.redrawCooldown - dt);
  state.emberTimer -= dt;
  if (state.emberTimer <= 0) {
    igniteEmber(state);
    state.emberTimer = EMBER_EVERY_SECONDS;
  }
  for (const tile of state.rack) {
    if (tile.ember) {
      tile.emberLeft -= dt;
      if (tile.emberLeft <= 0) {
        tile.ember = false;
        tile.emberLeft = 0;
      }
    }
  }
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = SCREEN_OVER;
    state.current = [];
    state.message = '';
  }
}

/** Points still needed to clear this level. */
export function pointsToTarget(state) {
  return Math.max(0, state.target - state.score);
}

/** Letter values, for the help panel. */
export { LETTER_VALUES };
