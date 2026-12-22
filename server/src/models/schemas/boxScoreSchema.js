import mongoose from 'mongoose';

const nullableNum = { type: Number, default: null };

export const boxScoreSchema = new mongoose.Schema(
  {
    playerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null,
    },
    guestTempId: {
      type: String,
      default: null,
    },
    side: {
      type: String,
      enum: ['A', 'B', 'our'],
      default: 'our',
    },
    isStarter: {
      type: Boolean,
      default: false,
    },
    minutesSec: nullableNum,

    // Scoring & Shooting (separated inside vs outside arc for 1-2 <-> 2-3 normalization)
    insideFgm: nullableNum,
    insideFga: nullableNum,
    outsideFgm: nullableNum,
    outsideFga: nullableNum,
    ftm: nullableNum,
    fta: nullableNum,
    pts: { type: Number, default: 0 },

    // Traditional
    oreb: nullableNum,
    dreb: nullableNum,
    reb: { type: Number, default: 0 },
    ast: { type: Number, default: 0 },
    stl: { type: Number, default: 0 },
    blk: { type: Number, default: 0 },
    blka: nullableNum,
    tov: { type: Number, default: 0 },
    pf: { type: Number, default: 0 },
    fd: nullableNum,

    // Impact
    plusMinus: nullableNum,

    // Misc Scoring Breakdown (optional collapsible section)
    ptsFastBreak: nullableNum,
    ptsOffTurnovers: nullableNum,
    ptsInPaint: nullableNum,
    ptsSecondChance: nullableNum,

    // Hustle Stats (optional collapsible section)
    deflections: nullableNum,
    looseBallsRecovered: nullableNum,
    chargesDrawn: nullableNum,
    screenAssists: nullableNum,
    contestedShots2pt: nullableNum,
    contestedShots3pt: nullableNum,
    boxOuts: nullableNum,
  },
  { _id: false }
);

export const boxTotalsSchema = new mongoose.Schema(
  {
    minutesSec: nullableNum,
    pts: nullableNum,
    insideFgm: nullableNum,
    insideFga: nullableNum,
    outsideFgm: nullableNum,
    outsideFga: nullableNum,
    ftm: nullableNum,
    fta: nullableNum,
    oreb: nullableNum,
    dreb: nullableNum,
    reb: nullableNum,
    ast: nullableNum,
    stl: nullableNum,
    blk: nullableNum,
    tov: nullableNum,
    pf: nullableNum,
  },
  { _id: false }
);

export const timerConfigSchema = new mongoose.Schema(
  {
    isTimed: { type: Boolean, default: false },
    periods: { type: Number, enum: [1, 2, 4], default: 1 },
    periodDurationSec: { type: Number, default: 600 }, // 10 min default
    clockType: { type: String, enum: ['running', 'stop'], default: 'stop' },
    shotClockSec: { type: Number, default: null }, // 12, 14, 24, or null
    useTargetWithTimer: { type: Boolean, default: false },
  },
  { _id: false }
);

export const timerStateSchema = new mongoose.Schema(
  {
    currentPeriod: { type: Number, default: 1 },
    isRunning: { type: Boolean, default: false },
    startedAt: { type: Date, default: null },
    elapsedMsAtPause: { type: Number, default: 0 },
    overtimeCount: { type: Number, default: 0 },
    shotClockStartedAt: { type: Date, default: null },
    shotClockElapsedMsAtPause: { type: Number, default: 0 },
    isShotClockRunning: { type: Boolean, default: false },
  },
  { _id: false }
);

export const scoringConfigSchema = new mongoose.Schema(
  {
    pointSystem: {
      type: String,
      enum: ['1_2', '2_3'],
      default: '1_2',
    },
    targetScore: {
      type: Number,
      default: 11,
    },
    winByTwo: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

export function normalizeBoxScoreEntry(raw, pointSystem = '1_2') {
  const entry = { ...raw };
  const insideW = pointSystem === '2_3' ? 2 : 1;
  const outsideW = pointSystem === '2_3' ? 3 : 2;

  // Ensure FGA/FTA is at least FGM/FTM when makes are recorded
  if (entry.insideFgm !== null && entry.insideFgm !== undefined) {
    const inM = Math.max(0, Number(entry.insideFgm || 0));
    entry.insideFgm = inM;
    if (entry.insideFga === null || entry.insideFga === undefined || Number(entry.insideFga) < inM) {
      entry.insideFga = inM;
    }
  }
  if (entry.outsideFgm !== null && entry.outsideFgm !== undefined) {
    const outM = Math.max(0, Number(entry.outsideFgm || 0));
    entry.outsideFgm = outM;
    if (
      entry.outsideFga === null ||
      entry.outsideFga === undefined ||
      Number(entry.outsideFga) < outM
    ) {
      entry.outsideFga = outM;
    }
  }
  if (entry.ftm !== null && entry.ftm !== undefined) {
    const ftM = Math.max(0, Number(entry.ftm || 0));
    entry.ftm = ftM;
    if (entry.fta === null || entry.fta === undefined || Number(entry.fta) < ftM) {
      entry.fta = ftM;
    }
  }

  const hasShots =
    (entry.insideFgm !== null && entry.insideFgm !== undefined) ||
    (entry.outsideFgm !== null && entry.outsideFgm !== undefined) ||
    (entry.ftm !== null && entry.ftm !== undefined);

  if (hasShots && (entry.pts === null || entry.pts === undefined || entry.autoCalcPts)) {
    const inM = Number(entry.insideFgm || 0);
    const outM = Number(entry.outsideFgm || 0);
    const ftM = Number(entry.ftm || 0);
    entry.pts = inM * insideW + outM * outsideW + ftM;
  }

  const hasSplitReb =
    (entry.oreb !== null && entry.oreb !== undefined) ||
    (entry.dreb !== null && entry.dreb !== undefined);

  if (hasSplitReb) {
    entry.reb = Number(entry.oreb || 0) + Number(entry.dreb || 0);
  }

  // Coerce cleared numeric counting fields back to 0 so null is never persisted for core counters
  for (const field of ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'pf']) {
    if (entry[field] === null || entry[field] === undefined || Number.isNaN(Number(entry[field]))) {
      entry[field] = 0;
    } else {
      entry[field] = Number(entry[field]);
    }
  }

  delete entry.autoCalcPts;
  return entry;
}

const STATLINE_NONZERO_FIELDS = [
  'insideFgm',
  'insideFga',
  'outsideFgm',
  'outsideFga',
  'ftm',
  'fta',
  'pts',
  'oreb',
  'dreb',
  'reb',
  'ast',
  'stl',
  'blk',
  'blka',
  'tov',
  'pf',
  'fd',
  'ptsFastBreak',
  'ptsOffTurnovers',
  'ptsInPaint',
  'ptsSecondChance',
  'deflections',
  'looseBallsRecovered',
  'chargesDrawn',
  'screenAssists',
  'contestedShots2pt',
  'contestedShots3pt',
  'boxOuts',
];

/**
 * Returns true if a boxScore row has at least one non-zero basketball statline metric.
 */
export function hasNonZeroBoxScoreStat(row) {
  if (!row) return false;
  for (const field of STATLINE_NONZERO_FIELDS) {
    if (row[field] !== null && row[field] !== undefined && Number(row[field]) > 0) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true if the match as a whole has recorded individual player statistics
 * (at least one player row with a non-zero statline metric).
 * Score-only matches where all statlines are 0/null return false.
 */
export function hasRecordedMatchBoxScore(boxScore = []) {
  if (!Array.isArray(boxScore) || boxScore.length === 0) return false;
  return boxScore.some((row) => hasNonZeroBoxScoreStat(row));
}

/**
 * Inside a match that HAS recorded player stats, returns true if an individual player row
 * contains tracked activity (any non-zero stat, tracked minutes, or recorded +/-).
 */
export function hasTrackedPlayerRow(row) {
  if (!row) return false;
  if (hasNonZeroBoxScoreStat(row)) return true;
  if (row.minutesSec !== null && row.minutesSec !== undefined && Number(row.minutesSec) > 0) {
    return true;
  }
  if (row.plusMinus !== null && row.plusMinus !== undefined) {
    return true;
  }
  return false;
}

/**
 * Normalizes and strips ghost all-zero boxScore rows when saving a match.
 * If the match has no recorded stats at all, returns [].
 */
export function sanitizeBoxScoreList(rawList = [], pointSystem = '1_2') {
  if (!Array.isArray(rawList) || rawList.length === 0) return [];
  const normalized = rawList.map((b) => normalizeBoxScoreEntry(b, pointSystem));
  if (!hasRecordedMatchBoxScore(normalized)) return [];
  return normalized.filter((r) => hasTrackedPlayerRow(r));
}
