import mongoose from 'mongoose';
import { scoringConfigSchema, timerConfigSchema } from './schemas/boxScoreSchema.js';

const entrySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  playerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
});

const podiumSlotSchema = new mongoose.Schema(
  {
    rank: { type: Number, enum: [1, 2, 3], required: true },
    entryId: { type: mongoose.Schema.Types.ObjectId, default: null },
    name: { type: String, required: true, trim: true },
    playerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
    recordLabel: { type: String, default: '' },
  },
  { _id: false }
);

const kotcConfigSchema = new mongoose.Schema(
  {
    variant: {
      type: String,
      enum: ['1v1_queue', '1v2_cutthroat'],
      default: '1v2_cutthroat',
    },
    onScoreAction: {
      type: String,
      enum: ['rotate_next', 'stay_on_offense'],
      default: 'rotate_next',
    },
    winCondition: {
      type: String,
      enum: ['target_score', 'timer_end', 'manual_end'],
      default: 'target_score',
    },
    initialQueuePlayerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
  },
  { _id: false }
);

const tournamentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    startDate: { type: Date, default: Date.now },
    endDate: { type: Date, default: null },
    status: {
      type: String,
      enum: ['upcoming', 'ongoing', 'completed'],
      default: 'ongoing',
      index: true,
    },
    format: {
      type: String,
      enum: ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'],
      required: true,
      index: true,
    },
    mode: {
      type: String,
      enum: ['round_robin', 'single_elim', 'double_elim', 'rotating_pairs', 'kotc_session'],
      required: true,
    },
    scoringConfig: {
      type: scoringConfigSchema,
      default: () => ({ pointSystem: '1_2', targetScore: 11, winByTwo: false }),
    },
    timerConfig: {
      type: timerConfigSchema,
      default: () => ({ isTimed: false }),
    },
    kotcConfig: {
      type: kotcConfigSchema,
      default: null,
    },
    rosterPlayerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
    entries: {
      type: [entrySchema],
      default: [],
    },
    awards: {
      championEntryId: { type: mongoose.Schema.Types.ObjectId, default: null },
      championName: { type: String, default: '' },
      championPlayerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Player' }],
      podium: { type: [podiumSlotSchema], default: [] },
      mvpPlayerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
      topScorerPlayerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Player', default: null },
      notes: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

tournamentSchema.pre('validate', function preValidate(next) {
  if (this.format === 'kotc') {
    if (!this.kotcConfig) {
      this.kotcConfig = {
        variant: '1v2_cutthroat',
        onScoreAction: 'rotate_next',
        winCondition: 'target_score',
        initialQueuePlayerIds: this.rosterPlayerIds || [],
      };
    } else if (!this.kotcConfig.onScoreAction) {
      this.kotcConfig.onScoreAction =
        this.kotcConfig.variant === '1v1_queue' ? 'stay_on_offense' : 'rotate_next';
    }
  }
  next();
});

export const Tournament = mongoose.model('Tournament', tournamentSchema);
