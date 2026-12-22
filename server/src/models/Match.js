import mongoose from 'mongoose';
import {
  boxScoreSchema,
  boxTotalsSchema,
  scoringConfigSchema,
  timerConfigSchema,
  timerStateSchema,
} from './schemas/boxScoreSchema.js';

const matchSideSchema = new mongoose.Schema(
  {
    entryId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, default: '' },
    playerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
    score: { type: Number, default: 0 },
  },
  { _id: false }
);

const kotcStandingSchema = new mongoose.Schema(
  {
    playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', required: true },
    points: { type: Number, default: 0 },
    insideFgm: { type: Number, default: 0 },
    outsideFgm: { type: Number, default: 0 },
    rebounds: { type: Number, default: 0 },
    turnoversOrOob: { type: Number, default: 0 },
    maxStreak: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    turnsPlayed: { type: Number, default: 0 },
  },
  { _id: false }
);

const kotcEventSchema = new mongoose.Schema(
  {
    seq: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
    type: {
      type: String,
      enum: ['score', 'rebound', 'oob_stop', 'manual_adjust'],
      required: true,
    },
    actorPlayerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
    pointsAdded: { type: Number, default: 0 },
    shotKind: { type: String, enum: ['inside', 'outside', null], default: null },
    snapshotBefore: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    tournamentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tournament',
      default: null,
      index: true,
    },
    format: {
      type: String,
      enum: ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'],
      required: true,
      index: true,
    },
    matchType: {
      type: String,
      enum: ['standard', 'kotc_session'],
      default: 'standard',
    },
    round: { type: Number, default: 1 },
    roundLabel: { type: String, default: '' },
    matchOrder: { type: Number, default: 1 },
    bracketSlot: { type: Number, default: null },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed'],
      default: 'scheduled',
      index: true,
    },
    playedAt: { type: Date, default: Date.now, index: true },
    videoUrl: { type: String, default: '' },
    notes: { type: String, default: '' },

    scoringConfig: {
      type: scoringConfigSchema,
      default: () => ({ pointSystem: '1_2', targetScore: 11, winByTwo: false }),
    },
    timerConfig: {
      type: timerConfigSchema,
      default: () => ({ isTimed: false }),
    },
    timerState: {
      type: timerStateSchema,
      default: () => ({ currentPeriod: 1, isRunning: false, elapsedMsAtPause: 0, overtimeCount: 0 }),
    },

    // Standard modes (1v1, 2v2, 3v3, 2v2_individual)
    sideA: { type: matchSideSchema, default: () => ({ score: 0, playerIds: [] }) },
    sideB: { type: matchSideSchema, default: () => ({ score: 0, playerIds: [] }) },
    periodScores: {
      type: [
        {
          label: { type: String, required: true },
          sideAScore: { type: Number, default: 0 },
          sideBScore: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    winnerSide: {
      type: String,
      enum: ['A', 'B', 'D', null],
      default: null,
    },
    winnerEntryId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    mvpPlayerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Player',
      default: null,
    },

    // KOTC Mode (format === 'kotc' / matchType === 'kotc_session')
    kotcConfig: {
      variant: { type: String, enum: ['1v1_queue', '1v2_cutthroat'], default: '1v2_cutthroat' },
      onScoreAction: { type: String, enum: ['rotate_next', 'stay_on_offense'], default: 'rotate_next' },
      winCondition: { type: String, enum: ['target_score', 'timer_end', 'manual_end'], default: 'target_score' },
    },
    kotcState: {
      offensePlayerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
      defenderPlayerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
      queuePlayerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
    },
    kotcStandings: {
      type: [kotcStandingSchema],
      default: [],
    },
    kotcEventLog: {
      type: [kotcEventSchema],
      default: [],
    },

    // Shared NBA Box Score
    boxScore: {
      type: [boxScoreSchema],
      default: [],
    },
    teamBoxTotals: {
      type: boxTotalsSchema,
      default: null,
    },
    oppBoxTotals: {
      type: boxTotalsSchema,
      default: null,
    },
  },
  { timestamps: true }
);

export const Match = mongoose.model('Match', matchSchema);
