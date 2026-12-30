// Fold puzzles: preset houses where one fold (the whole game in miniature)
// has to reach a target score. Setup, judging and solvability live here so
// the tests can prove all 24 puzzles beatable before they ship.

import { PUZZLES, SHEET } from './data.js';
import { creasesForPuzzle, previewFold, signedScore } from './fold.js';
import { makeStone } from './physics.js';

export function setupPuzzle(index) {
  const puzzle = PUZZLES[index];
  const stones = puzzle.stones.map(([team, x, dy]) => {
    const s = makeStone(team, x, SHEET.houseY + dy);
    s.moving = false;
    return s;
  });
  return {
    index,
    puzzle,
    stones,
    creases: creasesForPuzzle(puzzle),
    startScore: signedScore(stones, 0),
  };
}

// Judge a finished puzzle attempt: points scored for the player vs target.
export function judgePuzzle(puzzle, stones) {
  const points = Math.max(0, signedScore(stones, 0));
  return { points, target: puzzle.target, solved: points >= puzzle.target };
}

// Every crease outcome for a puzzle, best first. Used by the hint line and
// by the solvability test.
export function puzzleOutcomes(index) {
  const { puzzle, stones, creases } = setupPuzzle(index);
  return creases
    .map((crease) => {
      const preview = previewFold(stones, crease, 0);
      return {
        crease,
        points: Math.max(0, preview.after),
        delta: preview.delta,
        intoHouse: preview.mineIntoHouse,
        rivalOut: preview.theirsOutOfHouse,
        solves: Math.max(0, preview.after) >= puzzle.target,
      };
    })
    .sort((a, b) => b.points - a.points);
}

export function puzzleIsSolvable(index) {
  return puzzleOutcomes(index).some((o) => o.solves);
}

export function nextUnsolvedPuzzle(progress, from = 0) {
  for (let step = 0; step < PUZZLES.length; step++) {
    const i = (from + step) % PUZZLES.length;
    if (!progress.puzzleStars[i]) return i;
  }
  return from % PUZZLES.length;
}
