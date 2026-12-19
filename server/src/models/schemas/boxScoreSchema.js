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

  const hasShots =
    entry.insideFgm !== null && entry.insideFgm !== undefined ||
    entry.outsideFgm !== null && entry.outsideFgm !== undefined ||
    entry.ftm !== null && entry.ftm !== undefined;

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

  delete entry.autoCalcPts;
  return entry;
}
