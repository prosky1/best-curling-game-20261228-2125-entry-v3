// FOLD THE SHEET — content tables. Every number on the cover is counted from
// these arrays at boot (see contentCounts), so the poster can never lie:
// 12 rinks, 16 named skips, 24 fold puzzles, 36 stars, 10 ends, 16 stones.

export const MATCH = {
  ends: 10,
  stonesPerEnd: 16, // 8 per team, alternating, hammer throws last
  stonesPerTeam: 8,
  foldsPerEndPerTeam: 1,
};

export const SHEET = {
  halfWidth: 2.3, // metres from centre line to each side line
  hackY: 0, // where every stone is delivered from
  nearHogY: 4.2,
  farHogY: 16.4,
  houseY: 21, // tee / button
  houseR: 1.83, // outer ring (12-foot)
  backY: 23.4,
  endY: 25.2,
  stoneR: 0.165,
};

// 12 rinks. friction scales stone deceleration, curl scales lateral bend,
// palette repaints the whole sheet so each stop on the tour looks different.
export const RINKS = [
  { name: 'Paper Mill Hall', town: 'Creaseford', friction: 1.0, curl: 1.0, ice: '#dceef7', iceDeep: '#a9cfe4', ringA: '#c8372d', ringB: '#1d5fa8', trim: '#123a5c', note: 'Home ice. True and forgiving.' },
  { name: 'Ledger Rink', town: 'Column Bay', friction: 0.96, curl: 1.08, ice: '#e2f0e9', iceDeep: '#a8d2bd', ringA: '#0f7a5c', ringB: '#e0a100', trim: '#0b3d2e', note: 'Ruled lines, honest curl.' },
  { name: 'Origami Dome', town: 'Foldhaven', friction: 0.93, curl: 1.16, ice: '#f3e9f7', iceDeep: '#c9a9dd', ringA: '#7b2d8b', ringB: '#e4572e', trim: '#3c1450', note: 'Crisp ice, big bend late.' },
  { name: 'Harbour Paper Co.', town: 'Saltwick', friction: 1.05, curl: 0.92, ice: '#d9ecf2', iceDeep: '#8fbccd', ringA: '#0e6e8c', ringB: '#d94f30', trim: '#083344', note: 'Heavy coastal sheet.' },
  { name: 'Atlas Arena', town: 'Meridian', friction: 0.9, curl: 1.22, ice: '#e8eef7', iceDeep: '#a9bde0', ringA: '#274690', ringB: '#c8372d', trim: '#101f45', note: 'Fast, swingy, unforgiving.' },
  { name: 'Envelope Bowl', town: 'Postmark', friction: 1.02, curl: 1.0, ice: '#f7efdc', iceDeep: '#ddc493', ringA: '#b3541e', ringB: '#33658a', trim: '#4a2c10', note: 'Warm lights, sealed ends.' },
  { name: 'Blueprint Ice', town: 'Drafton', friction: 0.94, curl: 1.12, ice: '#dbe7f5', iceDeep: '#93aed6', ringA: '#1d4e89', ringB: '#f2f5f9', trim: '#0d2c52', note: 'Drawn to scale, folds included.' },
  { name: 'Kite Festival Rink', town: 'Gustmere', friction: 0.88, curl: 1.3, ice: '#e6f4f1', iceDeep: '#9fd0c2', ringA: '#12836f', ringB: '#e4572e', trim: '#063f35', note: 'Stones fly. Sweep early.' },
  { name: 'Granite Quarry Hall', town: 'Splitrock', friction: 1.08, curl: 0.86, ice: '#e9e7e2', iceDeep: '#b5b0a4', ringA: '#5a5148', ringB: '#a63d2a', trim: '#2e2a24', note: 'Slow sheet, take-outs rule.' },
  { name: 'Postcard Pavilion', town: 'Wishford', friction: 0.95, curl: 1.1, ice: '#fdeef0', iceDeep: '#efb7c2', ringA: '#c2185b', ringB: '#1565c0', trim: '#4a0e2c', note: 'Pretty, and it bites.' },
  { name: 'Cartographer’s Court', town: 'True North', friction: 0.91, curl: 1.18, ice: '#eef3e4', iceDeep: '#b9c99b', ringA: '#4a7729', ringB: '#8c5a12', trim: '#233d12', note: 'Every crease is a border.' },
  { name: 'The Grand Fold', town: 'Creaseford', friction: 0.89, curl: 1.26, ice: '#f4ecd8', iceDeep: '#cbb27a', ringA: '#8c1d18', ringB: '#123a5c', trim: '#2a1a08', note: 'Final sheet. Gold trim, no mercy.' },
];

// 16 named skips, weakest to strongest. skill 0..1 tightens AI aim error,
// raises fold judgement, and picks bolder shots.
export const SKIPS = [
  { name: 'Pippa Page', style: 'Draws first, asks later', skill: 0.34, colour: '#e4572e' },
  { name: 'Tommy Tuck', style: 'Gentle guard keeper', skill: 0.4, colour: '#2e86ab' },
  { name: 'Wren Walker', style: 'Light touch, late curl', skill: 0.44, colour: '#12836f' },
  { name: 'Basil Bourn', style: 'Heavy take-outs', skill: 0.48, colour: '#7b2d8b' },
  { name: 'Marta Folden', style: 'First to crease the sheet', skill: 0.52, colour: '#c2185b' },
  { name: 'Ivo Lindqvist', style: 'Patient centre guards', skill: 0.56, colour: '#1565c0' },
  { name: 'June Castellan', style: 'Freezes to anything', skill: 0.6, colour: '#b3541e' },
  { name: 'Rory MacCrease', style: 'Folds under pressure', skill: 0.63, colour: '#4a7729' },
  { name: 'Sana Iqbal', style: 'Surgical draws', skill: 0.67, colour: '#0e6e8c' },
  { name: 'Vera Voss', style: 'Never wastes the hammer', skill: 0.7, colour: '#5a5148' },
  { name: 'Hugo Delacroix', style: 'Diagonal thinker', skill: 0.74, colour: '#274690' },
  { name: 'Anya Petrova', style: 'Counts three shots ahead', skill: 0.78, colour: '#a63d2a' },
  { name: 'Silas Quill', style: 'Writes ends in ink', skill: 0.82, colour: '#123a5c' },
  { name: 'Noor Haddad', style: 'Mirror-image shot caller', skill: 0.86, colour: '#8c5a12' },
  { name: 'Elif Saracoglu', style: 'Fold or freeze, always right', skill: 0.91, colour: '#6a1b9a' },
  { name: 'The Creasekeeper', style: 'Folds the sheet like a letter', skill: 0.96, colour: '#8c1d18' },
];

// 24 fold puzzles. Each is a preset house and a target: fold once on one of
// the three creases shown to score at least `target`. `stones` are
// [team, x, yOffsetFromTee]; team 0 = you (red), 1 = rival (blue).
// `solution` is the intended crease id (see fold.js CREASES: 0 west, 1 east,
// 2 back, 3 front, 4 diagonal NE, 5 diagonal SW). Creases are offset from the
// tee on purpose — a crease through the button would preserve every stone's
// distance and change nothing. Headless tests prove every puzzle solvable.
const P = (name, target, solution, stones, brief) => ({ name, target, solution, stones, brief });
export const PUZZLES = [
  P('First Crease', 2, 0, [[0, -1.95, 0.5], [0, -1.85, -0.8], [1, 0.35, 0.2]], 'Two of yours sit wide west. One fold brings both home.'),
  P('Mirror, Mirror', 2, 1, [[0, 1.6, -0.3], [0, 1.45, 0.65], [1, -0.3, -0.15]], 'The rival counts one. Flip your east pair in.'),
  P('Tee Time', 3, 2, [[0, 0.25, 2.6], [0, -0.4, 2.9], [0, 0.7, 3.1], [1, 0.15, 0.3]], 'Three stones stranded past the house. Fold them back.'),
  P('Short Sheet', 2, 3, [[0, -0.3, -3.0], [0, 0.45, -2.7], [1, -0.2, 0.25]], 'Your draws came up short. The front crease fixes that.'),
  P('Diagonal Argument', 2, 4, [[0, 1.9, 1.7], [0, 1.55, 2.05], [1, 0.3, -0.2]], 'Only the diagonal crease reaches those two.'),
  P('Out of the House', 1, 0, [[0, -1.55, 0.9], [1, 0.2, 0.1], [1, 0.55, -0.3]], 'Fold their counting pair clean out of the house.'),
  P('Guard Duty', 2, 5, [[0, -1.8, -1.55], [0, -1.45, -1.95], [1, 0.2, 0.35]], 'Guards on the wrong side of the diagonal.'),
  P('Double Flip', 3, 1, [[0, 1.6, 0.9], [0, 1.75, -0.2], [0, 1.45, -1.1], [1, -0.4, 0.1]], 'Three wide east, one fold, three counting.'),
  P('Back Door', 2, 2, [[0, 0.9, 2.75], [0, -0.85, 2.95], [1, 0.1, -0.3]], 'Through the back of the house, mirrored.'),
  P('Corner Pocket', 2, 4, [[0, 2.05, 1.25], [0, 1.7, 1.7], [1, -0.35, 0.25]], 'Tucked in the corner. Crease them in.'),
  P('Swap Meet', 2, 0, [[0, -1.6, 0.15], [0, -1.4, 0.95], [1, 1.45, -0.5], [1, 0.3, 0.2]], 'Both teams wide. Only yours land counting.'),
  P('Long Letter', 3, 3, [[0, 0.15, -3.2], [0, -0.55, -2.85], [0, 0.75, -3.45], [1, 0.25, 0.2]], 'A whole end left short. Fold the letter shut.'),
  P('Crossed Lines', 2, 5, [[0, -2.0, -1.35], [0, -1.65, -1.8], [1, 0.25, 0.3]], 'The diagonal runs the other way here.'),
  P('Button Thief', 1, 1, [[0, 1.7, 0.05], [1, -0.18, -0.12]], 'One stone, one crease, steal the button.'),
  P('Frozen Pair', 2, 2, [[0, 0.35, 2.5], [0, 0.05, 2.85], [1, -0.3, 0.4]], 'Frozen behind the house. Unfreeze by folding.'),
  P('Wide Load', 3, 0, [[0, -1.7, 1.0], [0, -1.85, 0.0], [0, -1.6, -1.0], [1, 0.4, 0.15]], 'A whole flank, mirrored in one motion.'),
  P('Understudy', 2, 4, [[0, 1.35, 2.2], [0, 1.75, 1.85], [1, 0.3, 0.2]], 'Long and wide — the diagonal does both.'),
  P('Paper Trail', 2, 3, [[0, -1.0, -2.75], [0, 1.05, -3.0], [1, 0.15, 0.3]], 'Split pair, same crease, same house.'),
  P('Creasekeeper’s Test', 3, 4, [[0, 2.1, 1.85], [0, 1.75, 2.25], [0, 2.3, 1.45], [1, 0.3, 0.1]], 'Three in the far corner. One diagonal.'),
  P('Hammer and Fold', 2, 1, [[0, 1.55, -0.55], [0, 1.65, 0.5], [1, -0.45, -0.3], [1, -0.7, 0.35]], 'Last stone of the end is a fold, not a throw.'),
  P('Blank Saver', 1, 3, [[0, 0.5, -2.55], [1, -0.15, 0.2]], 'Save the blank: one short stone, front crease.'),
  P('Full House Flip', 4, 0, [[0, -1.6, 1.1], [0, -1.85, 0.35], [0, -1.65, -0.45], [0, -1.45, -1.15], [1, 0.35, 0.25]], 'Four counting after one fold. The poster shot.'),
  P('Diagonal Finale', 3, 5, [[0, -2.05, -1.15], [0, -1.75, -1.65], [0, -2.25, -0.65], [1, 0.3, -0.2]], 'South-west flank, diagonal crease, three points.'),
  P('The Grand Fold', 4, 2, [[0, 0.2, 3.0], [0, -0.7, 2.75], [0, 0.85, 2.65], [0, -0.15, 3.35], [1, 0.25, 0.3]], 'Four stones past the back line. Fold the sheet home.'),
];

// Stars: 24 puzzle stars (one per puzzle) + 12 rink stars (win a match on
// each rink) = 36. Counted, never typed into the UI as a bare number.
export const STAR_SOURCES = { puzzles: PUZZLES.length, rinks: RINKS.length };
export const TOTAL_STARS = STAR_SOURCES.puzzles + STAR_SOURCES.rinks;

export function contentCounts() {
  return {
    rinks: RINKS.length,
    skips: SKIPS.length,
    puzzles: PUZZLES.length,
    stars: TOTAL_STARS,
    ends: MATCH.ends,
    stonesPerEnd: MATCH.stonesPerEnd,
  };
}

export const TEAM = [
  { key: 'you', label: 'YOU', colour: '#d63a2f', dark: '#8c1d18' },
  { key: 'rival', label: 'RIVAL', colour: '#1d5fa8', dark: '#123a5c' },
];
