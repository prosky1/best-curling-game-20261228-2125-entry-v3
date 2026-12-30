// Campaign progress: the 12-rink tour, the 16-skip ladder, puzzle stars.
// Saved in localStorage; every count shown in the UI is derived from here.

import { PUZZLES, RINKS, SKIPS, TOTAL_STARS } from './data.js';

const SAVE_KEY = 'fold-the-sheet-progress-v1';

export function freshProgress() {
  return {
    rinkStars: RINKS.map(() => false), // win a match on the rink
    puzzleStars: PUZZLES.map(() => false),
    skipsBeaten: SKIPS.map(() => false),
    matchesWon: 0,
    matchesPlayed: 0,
    foldsPlayed: 0,
  };
}

export function loadProgress(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return freshProgress();
    const parsed = JSON.parse(raw);
    const base = freshProgress();
    for (const key of ['rinkStars', 'puzzleStars', 'skipsBeaten']) {
      if (Array.isArray(parsed[key])) {
        base[key] = base[key].map((_, i) => parsed[key][i] === true);
      }
    }
    for (const key of ['matchesWon', 'matchesPlayed', 'foldsPlayed']) {
      if (Number.isFinite(parsed[key])) base[key] = parsed[key];
    }
    return base;
  } catch {
    return freshProgress();
  }
}

export function saveProgress(storage, progress) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Private mode or a full store: the game still plays, it just forgets.
  }
}

export function starCount(progress) {
  const rink = progress.rinkStars.filter(Boolean).length;
  const puzzle = progress.puzzleStars.filter(Boolean).length;
  return { rink, puzzle, total: rink + puzzle, max: TOTAL_STARS };
}

// The next tour stop: first rink without a star, paired with the skip whose
// ladder rung matches how far the tour has travelled. Beating the last rink
// pairs you with The Creasekeeper for the rematch.
export function nextTourStop(progress) {
  const rinkIndex = progress.rinkStars.findIndex((s) => !s);
  const rink = rinkIndex === -1 ? RINKS.length - 1 : rinkIndex;
  const beaten = progress.skipsBeaten.filter(Boolean).length;
  const skip = Math.min(SKIPS.length - 1, Math.max(rink, beaten));
  return { rinkIndex: rink, skipIndex: skip, rink: RINKS[rink], skip: SKIPS[skip] };
}

export function recordMatchResult(progress, rinkIndex, skipIndex, won) {
  progress.matchesPlayed++;
  if (won) {
    progress.matchesWon++;
    if (rinkIndex >= 0 && rinkIndex < RINKS.length) progress.rinkStars[rinkIndex] = true;
    if (skipIndex >= 0 && skipIndex < SKIPS.length) progress.skipsBeaten[skipIndex] = true;
  }
  return progress;
}

export function recordPuzzleSolved(progress, puzzleIndex) {
  if (puzzleIndex >= 0 && puzzleIndex < PUZZLES.length) {
    progress.puzzleStars[puzzleIndex] = true;
  }
  return progress;
}
