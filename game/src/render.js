// Chainspell's painter: turns game state into DOM. It never owns rules —
// game.js decides, this file only shows. Called after every input and every
// animation frame while the timer runs.
import { ROUND_SECONDS, chainMultiplier, lengthBonus } from './config.js';
import { baseScore, currentWord } from './game.js';

function $(id) {
  return document.getElementById(id);
}

export function createRenderer() {
  const rackEl = $('rack');
  const tiles = new Map();

  function ensureTile(tile) {
    let el = tiles.get(tile.id);
    if (el) return el;
    el = document.createElement('div');
    el.className = 'tile';
    el.dataset.tileId = tile.id;
    el.innerHTML = `<span class="letter">${tile.letter}</span><span class="value">${tile.value}</span><span class="ember-timer"></span>`;
    rackEl.appendChild(el);
    tiles.set(tile.id, el);
    return el;
  }

  function drawRack(state) {
    const seen = new Set();
    for (const tile of state.rack) {
      seen.add(tile.id);
      const el = ensureTile(tile);
      const used = state.current.includes(tile);
      el.classList.toggle('used', used);
      el.classList.toggle('ember', tile.ember);
      const timer = el.querySelector('.ember-timer');
      timer.textContent = tile.ember ? `${Math.ceil(tile.emberLeft)}s` : '';
    }
    for (const [id, el] of tiles) {
      if (!seen.has(id)) {
        el.remove();
        tiles.delete(id);
      }
    }
    // Keep the rack in state order.
    for (const tile of state.rack) rackEl.appendChild(tiles.get(tile.id));
  }

  function drawWord(state) {
    const wordEl = $('current-word');
    const word = currentWord(state);
    if (!word) {
      wordEl.textContent = 'Type or tap letters…';
      wordEl.classList.add('word-empty');
      $('word-score').textContent = '';
      return;
    }
    wordEl.classList.remove('word-empty');
    wordEl.textContent = word;
    const base = baseScore(state.current);
    const chained = state.requiredLetter !== null;
    const mult = chainMultiplier(chained ? state.chain + 1 : 0) * lengthBonus(word.length);
    $('word-score').innerHTML = `letters <b>${base}</b> × chain <b>${mult.toFixed(2)}</b> = <b>${Math.round(base * mult)} pts</b>`;
  }

  function drawHud(state) {
    $('hud-level').textContent = state.level;
    $('hud-score').textContent = state.score;
    $('hud-target').textContent = state.target;
    $('hud-time').textContent = Math.ceil(state.timeLeft);
    const progress = Math.min(1, state.score / state.target);
    $('target-fill').style.width = `${Math.round(progress * 100)}%`;
    const timeFill = $('time-fill');
    timeFill.style.width = `${Math.round((state.timeLeft / ROUND_SECONDS) * 100)}%`;
    timeFill.classList.toggle('low', state.timeLeft <= 10);
  }

  function drawChain(state) {
    const line = $('chain-line');
    if (!state.lastWord) {
      line.textContent = 'Spell any word to start the chain.';
    } else {
      line.innerHTML = `Last word: <b>${state.lastWord.toUpperCase()}</b> → your next word must start with <b>${state.requiredLetter.toUpperCase()}</b>`;
    }
    const chained = state.requiredLetter !== null;
    const mult = chainMultiplier(chained ? state.chain + 1 : 0);
    $('chain-mult').textContent = `CHAIN ×${mult.toFixed(1)}${state.chain > 0 ? ` (${state.chain} in a row)` : ''}`;
    const recent = state.wordsPlayed.slice(-4).map((entry) => `${entry.word.toUpperCase()} +${entry.gained}`);
    $('history').textContent = recent.length ? `Recent: ${recent.join(' · ')}` : '';
    $('btn-break').disabled = !state.requiredLetter || state.score < 10;
    $('btn-redraw').disabled = state.redrawCooldown > 0 || state.score < 15;
  }

  function drawMessage(state) {
    const el = $('message');
    el.textContent = state.message;
    el.className = state.messageKind || 'info';
  }

  function flashWord(kind) {
    const wordEl = $('current-word');
    wordEl.classList.remove('shake', 'pop');
    void wordEl.offsetWidth;
    wordEl.classList.add(kind === 'good' ? 'pop' : 'shake');
  }

  function draw(state) {
    drawHud(state);
    drawChain(state);
    drawWord(state);
    drawRack(state);
    drawMessage(state);
    $('title-screen').classList.toggle('hidden', state.screen !== 'title');
    $('over-screen').classList.toggle('hidden', state.screen !== 'over');
  }

  function drawOver(state, best, isNewBest) {
    $('over-best').textContent = best;
    const rows = [
      ['Final score', state.score],
      ['Level reached', state.level],
      ['Words spelled', state.wordsPlayed.length],
      ['Longest chain', `${state.longestChain} chained`],
      ['Best word', state.bestWord ? `${state.bestWord.toUpperCase()} (+${state.bestWordScore})` : '—'],
      ['Target this level', state.target],
    ];
    $('over-stats').innerHTML = rows.map(([label, value]) => `<div>${label}<b>${value}</b></div>`).join('')
      + (isNewBest ? '<div class="new-best">★ New best score! ★</div>' : '');
  }

  function drawTitleBest(best) {
    $('title-best').textContent = best;
  }

  return {
    draw,
    drawOver,
    drawTitleBest,
    flashWord,
    /** The rack element, so input can listen for tile clicks. */
    rackEl,
  };
}
