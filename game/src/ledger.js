// The fold ledger: a running record of every fold in the match — end,
// crease, stones moved, stones flipped into and out of the house, and the
// score swing. Shown in the HUD panel and kept for the end-of-match summary.

export class FoldLedger {
  constructor() {
    this.entries = [];
  }

  record({ end, team, preview }) {
    const entry = {
      end,
      team,
      crease: preview.crease.label,
      moved: preview.stonesMoved,
      intoHouse: preview.mineIntoHouse, // preview is computed for the folding team
      rivalOut: preview.theirsOutOfHouse,
      lost: preview.stonesLost,
      before: preview.before,
      after: preview.after,
      delta: preview.delta,
    };
    this.entries.push(entry);
    return entry;
  }

  forEnd(end) {
    return this.entries.filter((e) => e.end === end);
  }

  summary() {
    const mine = this.entries.filter((e) => e.team === 0);
    const theirs = this.entries.filter((e) => e.team === 1);
    const sum = (list, key) => list.reduce((n, e) => n + e[key], 0);
    return {
      folds: this.entries.length,
      myFolds: mine.length,
      rivalFolds: theirs.length,
      myNetSwing: sum(mine, 'delta'),
      rivalNetSwing: sum(theirs, 'delta'),
      stonesFlippedIntoHouse: sum(this.entries, 'intoHouse'),
    };
  }
}

export function formatLedgerEntry(entry, teamLabel) {
  const swing = entry.delta > 0 ? `+${entry.delta}` : `${entry.delta}`;
  const parts = [
    `End ${entry.end}`,
    teamLabel,
    entry.crease,
    `${entry.moved} flipped`,
  ];
  if (entry.intoHouse > 0) parts.push(`${entry.intoHouse} in`);
  if (entry.rivalOut > 0) parts.push(`${entry.rivalOut} rival out`);
  parts.push(`swing ${swing}`);
  return parts.join(' · ');
}
