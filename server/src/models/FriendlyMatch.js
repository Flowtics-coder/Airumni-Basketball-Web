import mongoose from 'mongoose';
import {
  boxScoreSchema,
  boxTotalsSchema,
  scoringConfigSchema,
  timerConfigSchema,
  timerStateSchema,
} from './schemas/boxScoreSchema.js';

const guestPlayerSchema = new mongoose.Schema(
  {
    tempId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    jerseyNumber: { type: Number, default: null },
    position: { type: String, enum: ['PG', 'SG', 'SF', 'PF', 'C', ''], default: '' },
  },
  { _id: false }
);

const friendlyMatchSchema = new mongoose.Schema(
  {
    title: { type: String, default: '', trim: true },
    format: {
      type: String,
      // Extensible enum ready for future 2v2 / 1v1 friendlies
      enum: ['5v5', '4v4', '3v3', '2v2', '1v1'],
      default: '5v5',
      index: true,
    },
    playedAt: { type: Date, default: Date.now, index: true },
    location: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed'],
      default: 'completed',
      index: true,
    },
    scoringConfig: {
      type: scoringConfigSchema,
      default: function defaultScoring() {
        return {
          pointSystem: this.format === '5v5' ? '2_3' : '1_2',
          targetScore: this.format === '3v3' || this.format === '4v4' ? 21 : null,
          winByTwo: false,
        };
      },
    },
    timerConfig: {
      type: timerConfigSchema,
      default: function defaultTimer() {
        return {
          isTimed: this.format === '5v5',
          periods: this.format === '5v5' ? 4 : 1,
          periodDurationSec: 600,
          clockType: 'stop',
          shotClockSec: 24,
          useTargetWithTimer: false,
        };
      },
    },
    timerState: {
      type: timerStateSchema,
      default: () => ({ currentPeriod: 1, isRunning: false, elapsedMsAtPause: 0, overtimeCount: 0 }),
    },

    ourTeam: {
      score: { type: Number, default: 0 },
      playerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
      guestPlayers: { type: [guestPlayerSchema], default: [] },
    },

    opponent: {
      name: { type: String, required: true, trim: true },
      normalizedName: { type: String, index: true },
      colorHex: { type: String, default: '#EF4444' },
      logoUrl: { type: String, default: '' },
      score: { type: Number, default: 0 },
      rosterNote: { type: String, default: '' },
      boxTotals: { type: boxTotalsSchema, default: null },
    },

    periodScores: {
      type: [
        {
          label: { type: String, required: true },
          ourScore: { type: Number, default: 0 },
          oppScore: { type: Number, default: 0 },
        },
      ],
      default: [],
    },

    result: {
      type: String,
      enum: ['W', 'L', 'D', null],
      default: null,
    },

    mvpRef: {
      type: {
        type: String,
        enum: ['player', 'guest', null],
        default: null,
      },
      playerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
      guestTempId: { type: String, default: null },
    },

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

    videoUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

friendlyMatchSchema.pre('save', function preSave(next) {
  if (this.opponent?.name) {
    this.opponent.normalizedName = this.opponent.name.trim().toLowerCase();
  }
  if (this.status === 'completed') {
    const our = Number(this.ourTeam?.score || 0);
    const opp = Number(this.opponent?.score || 0);
    if (our > opp) this.result = 'W';
    else if (our < opp) this.result = 'L';
    else this.result = 'D';
  } else {
    this.result = null;
  }
  if (this.opponent?.boxTotals && !this.oppBoxTotals) {
    this.oppBoxTotals = this.opponent.boxTotals;
  }
  next();
});

export const FriendlyMatch = mongoose.model('FriendlyMatch', friendlyMatchSchema);
