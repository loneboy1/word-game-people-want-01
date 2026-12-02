// The screenshot scenes behind ?shot=start|play|chain|end. Each one plays the
// real rules forward from a fresh game for a fixed amount of simulated time,
// steered by a simple autopilot: take the longest chain-respecting word the
// rack can spell, break the chain when none exists, and keep playing. The
// frame is what a short game really looks like, and the same seed always
// gives the same frame.
import { breakChain, createGame, startGame, submitWord, tick } from './game.js';
import { findPlayableWord } from './solver.js';

const STEP = 1 / 30;

/** Play one word with the autopilot, or break the chain and retry. */
function autopilotWord(state) {
  let word = findPlayableWord(state, true);
  if (!word && state.requiredLetter) {
    breakChain(state);
    word = findPlayableWord(state, false);
  }
  if (!word) return false;
  for (const letter of word.toUpperCase()) {
    const tile = state.rack.find((candidate) => candidate.letter === letter && !state.current.includes(candidate));
    if (!tile) {
      state.current = [];
      return false;
    }
    state.current.push(tile);
  }
  const gained = submitWord(state);
  if (gained === null) state.current = [];
  return gained !== null;
}

/** Play for `seconds` of simulated time, one word every few seconds. */
function playFor(state, seconds) {
  let sinceWord = 0;
  for (let t = 0; t < seconds; t += STEP) {
    tick(state, STEP);
    if (state.screen !== 'play') break;
    sinceWord += STEP;
    if (sinceWord >= 4) {
      sinceWord = 0;
      autopilotWord(state);
    }
  }
}

/**
 * Set `state` to the named scene and return the best score to show on the
 * title screen. Any other name is the title scene.
 */
export function stageShot(name, state) {
  if (name !== 'play' && name !== 'chain' && name !== 'end') {
    return { best: 0 };
  }
  startGame(state);
  if (name === 'play') {
    playFor(state, 26);
    state.timeLeft = 47;
    return { best: state.score };
  }
  if (name === 'chain') {
    playFor(state, 45);
    state.timeLeft = 38;
    return { best: state.score };
  }
  // end: play a long game, then let the clock run out.
  playFor(state, 80);
  state.timeLeft = 1;
  tick(state, 2);
  return { best: state.score };
}

export { createGame };
