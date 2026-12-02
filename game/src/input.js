// Chainspell's input: physical keyboard and mouse/touch on the rack.
// One letter key adds the first matching unused tile to the word; clicking a
// tile toggles it in and out of the word. Enter submits, Backspace undoes one
// letter, Escape clears, S shuffles the rack.
import { SCREEN_PLAY } from './game.js';

export function createInput(state, actions, rackEl) {
  function addLetter(letter) {
    if (state.screen !== SCREEN_PLAY) return;
    const tile = state.rack.find((candidate) => candidate.letter === letter && !state.current.includes(candidate));
    if (tile) state.current.push(tile);
  }

  function toggleTile(tile) {
    if (state.screen !== SCREEN_PLAY) return;
    const index = state.current.indexOf(tile);
    if (index >= 0) state.current.splice(index, 1);
    else state.current.push(tile);
  }

  function onKeyDown(event) {
    if (state.screen !== SCREEN_PLAY) {
      if (event.key === 'Enter') actions.start();
      return;
    }
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      addLetter(key.toUpperCase());
      actions.refresh();
    } else if (key === 'Enter') {
      actions.submit();
    } else if (key === 'Backspace') {
      state.current.pop();
      actions.refresh();
    } else if (key === 'Escape') {
      state.current = [];
      actions.refresh();
    } else if (key === 's' || key === 'S') {
      actions.shuffle();
    }
  }

  function onRackClick(event) {
    const tileEl = event.target.closest('.tile');
    if (!tileEl) return;
    const tile = state.rack.find((candidate) => candidate.id === Number(tileEl.dataset.tileId));
    if (tile) {
      toggleTile(tile);
      actions.refresh();
    }
  }

  window.addEventListener('keydown', onKeyDown);
  rackEl.addEventListener('click', onRackClick);

  return { addLetter, toggleTile };
}
