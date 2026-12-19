import mongoose from 'mongoose';
import { calculateOvr, hasAnyNumericAttribute } from '../services/ovrEngine.js';

const attrField = {
  type: Number,
  min: 0,
  max: 100,
  default: null,
};

const badgeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    tier: {
      type: String,
      enum: ['bronze', 'silver', 'gold', 'hof'],
      default: 'bronze',
    },
    category: {
      type: String,
      default: 'general',
      trim: true,
    },
  },
  { _id: false }
);

const ratingHistorySchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    ovr: { type: Number, required: true },
    source: {
      type: String,
      enum: ['manual', 'stats_auto'],
      default: 'manual',
    },
    note: { type: String, default: '' },
  },
  { _id: false }
);

/**
 * Player Collection (players)
 * NOTE: Never hardcode W/L, PTS, or PPG on Player documents!
 * All match statistics are dynamically aggregated from `matches` and `friendlyMatches`.
 */
const playerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    nickname: { type: String, default: '', trim: true },
    jerseyNumber: { type: Number, default: null },
    memberTier: {
      type: String,
      enum: ['core', 'official', 'unofficial', 'retired'],
      default: 'official',
      index: true,
    },
    primaryPosition: {
      type: String,
      enum: ['PG', 'SG', 'SF', 'PF', 'C', null],
      default: null,
    },
    secondaryPosition: {
      type: String,
      enum: ['PG', 'SG', 'SF', 'PF', 'C', null],
      default: null,
    },
    heightCm: { type: Number, default: null },
    weightKg: { type: Number, default: null },
    wingspanCm: { type: Number, default: null },
    preferredHand: { type: String, enum: ['right', 'left', 'ambidextrous', null], default: null },
    shoeSize: { type: String, default: '' },
    archetype: { type: String, default: '', trim: true },
    avatarUrl: { type: String, default: '' },
    bio: { type: String, default: '' },
    socialLinks: {
      instagram: { type: String, default: '' },
      tiktok: { type: String, default: '' },
      facebook: { type: String, default: '' },
    },
    retiredAt: { type: Date, default: null },

    // Future Player Claim Profile Architecture (v2 ready)
    claimedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    claimStatus: {
      type: String,
      enum: ['unclaimed', 'pending', 'claimed'],
      default: 'unclaimed',
    },
    claimCode: {
      type: String,
      default: null,
      select: false, // Hidden from public queries so invite codes remain private
    },

    // Evaluation Metadata
    isEvaluated: {
      type: Boolean,
      default: false,
    },
    evaluationMode: {
      type: String,
      enum: ['manual', 'stats_assisted'],
      default: 'manual',
    },
    ovr: {
      type: Number,
      default: null,
    },

    // Full 37 NBA 2K Attributes across 7 Groups
    attributes: {
      // 1. Inside Scoring (8)
      insideScoring: {
        closeShot: attrField,
        drivingLayup: attrField,
        standingDunk: attrField,
        drivingDunk: attrField,
        postHook: attrField,
        postFade: attrField,
        postControl: attrField,
        drawFoul: attrField,
      },
      // 2. Outside Scoring (3)
      outsideScoring: {
        midRangeShot: attrField,
        threePointShot: attrField,
        freeThrow: attrField,
      },
      // 3. Playmaking (5)
      playmaking: {
        passAccuracy: attrField,
        ballHandle: attrField,
        speedWithBall: attrField,
        passIQ: attrField,
        passVision: attrField,
      },
      // 4. Defense (7)
      defense: {
        interiorDefense: attrField,
        perimeterDefense: attrField,
        steal: attrField,
        block: attrField,
        helpDefenseIQ: attrField,
        passPerception: attrField,
        defensiveConsistency: attrField,
      },
      // 5. Rebounding (2)
      rebounding: {
        offensiveRebound: attrField,
        defensiveRebound: attrField,
      },
      // 6. Athleticism (7)
      // Optional legacy NBA 2K fields if ever enabled in future: acceleration, lateralQuickness
      athleticism: {
        speed: attrField,
        agility: attrField,
        strength: attrField,
        vertical: attrField,
        stamina: attrField,
        hustle: attrField,
        overallDurability: attrField,
      },
      // 7. Intangibles & Mental (5)
      intangiblesMental: {
        shotIQ: attrField,
        offensiveConsistency: attrField,
        hands: attrField,
        intangibles: attrField,
        potential: attrField,
      },
    },

    badges: {
      type: [badgeSchema],
      default: [],
    },
    ratingHistory: {
      type: [ratingHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

playerSchema.pre('save', function preSave(next) {
  if (!this.isEvaluated || !hasAnyNumericAttribute(this.attributes)) {
    this.isEvaluated = false;
    this.ovr = null;
  } else {
    this.ovr = calculateOvr(this.attributes, this.primaryPosition, this.secondaryPosition, {
      isEvaluated: true,
    });
  }

  if (this.memberTier === 'retired' && !this.retiredAt) {
    this.retiredAt = new Date();
  } else if (this.memberTier !== 'retired') {
    this.retiredAt = null;
  }
  next();
});

export const Player = mongoose.model('Player', playerSchema);
