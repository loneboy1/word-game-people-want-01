// Boot and the one loop: input is read on events, the clock advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between three screens: title, play and game over.
//
// ?seed=N fixes the dealt letters. ?shot=start|play|chain|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  SCREEN_OVER,
  breakChain,
  createGame,
  redrawRack,
  shuffleRack,
  startGame,
  submitWord,
  tick,
} from './game.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const state = createGame(createRandom(seed));
const renderer = createRenderer();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts one visit.
  }
}

let best = readBest();
let wasOver = false;

const actions = {
  start() {
    startGame(state);
    wasOver = false;
    renderer.draw(state);
  },
  submit() {
    const gained = submitWord(state);
    renderer.flashWord(gained === null ? 'bad' : 'good');
    renderer.draw(state);
  },
  shuffle() {
    shuffleRack(state);
    renderer.draw(state);
  },
  refresh() {
    renderer.draw(state);
  },
};

const input = createInput(state, actions, renderer.rackEl);
void input;

function checkOver() {
  if (state.screen === SCREEN_OVER && !wasOver) {
    wasOver = true;
    const isNewBest = state.score > best;
    if (isNewBest) {
      best = state.score;
      saveBest(best);
    }
    renderer.drawOver(state, best, isNewBest);
  }
}

document.getElementById('btn-start').addEventListener('click', actions.start);
document.getElementById('btn-again').addEventListener('click', actions.start);
document.getElementById('btn-submit').addEventListener('click', actions.submit);
document.getElementById('btn-clear').addEventListener('click', () => {
  state.current = [];
  renderer.draw(state);
});
document.getElementById('btn-shuffle').addEventListener('click', actions.shuffle);
document.getElementById('btn-break').addEventListener('click', () => {
  breakChain(state);
  renderer.draw(state);
});
document.getElementById('btn-redraw').addEventListener('click', () => {
  redrawRack(state);
  renderer.draw(state);
});

renderer.drawTitleBest(best);

if (shot) {
  const scene = stageShot(shot, state);
  if (state.screen === SCREEN_OVER) renderer.drawOver(state, Math.max(best, scene.best), scene.best > best);
  let painted = 0;
  const paint = () => {
    renderer.draw(state);
    checkOver();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  renderer.draw(state);
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      tick(state, STEP);
      accumulator -= STEP;
    }
    renderer.draw(state);
    checkOver();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
