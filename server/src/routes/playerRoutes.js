import express from 'express';
import { Player } from '../models/Player.js';
import {
  requireAdmin,
  requireAuth,
  requireClaimedPlayerOrAdmin,
} from '../middleware/auth.js';
import { validateBody } from '../middleware/errorHandler.js';
import { playerSchema } from '../validators/schemas.js';
import {
  buildEmptyAttributes,
  calculateRadarAxes,
  getOvrTier,
  suggestRatingsFromStats,
} from '../services/ovrEngine.js';
import {
  computeClubRecordsAndStreaks,
  computePlayerCareerMatrix,
  computePlayerChemistryAndH2H,
} from '../services/statsService.js';

const router = express.Router();

const TIER_ORDER = {
  core: 0,
  official: 1,
  unofficial: 2,
  retired: 3,
};

function enrichPlayer(playerObj) {
  const isEval = Boolean(playerObj.isEvaluated && playerObj.ovr !== null);
  return {
    ...playerObj,
    ovr: isEval ? playerObj.ovr : null,
    ovrTier: getOvrTier(playerObj.ovr, isEval),
    radarAxes: calculateRadarAxes(playerObj.attributes, isEval),
  };
}

// GET /api/players — Public roster list
router.get('/', async (req, res, next) => {
  try {
    const { tier, position } = req.query;
    const filter = {};
    if (tier && tier !== 'all') filter.memberTier = tier;
    if (position && position !== 'all') {
      filter.$or = [{ primaryPosition: position }, { secondaryPosition: position }];
    }

    const players = await Player.find(filter).lean();
    const sorted = players
      .map(enrichPlayer)
      .sort((a, b) => {
        const tDiff = (TIER_ORDER[a.memberTier] ?? 9) - (TIER_ORDER[b.memberTier] ?? 9);
        if (tDiff !== 0) return tDiff;
        // Put TBE after evaluated players when sorting by OVR within a tier
        const aOvr = a.isEvaluated && typeof a.ovr === 'number' ? a.ovr : -1;
        const bOvr = b.isEvaluated && typeof b.ovr === 'number' ? b.ovr : -1;
        if (bOvr !== aOvr) return bOvr - aOvr;
        return (a.jerseyNumber ?? 999) - (b.jerseyNumber ?? 999);
      });

    return res.json({ players: sorted });
  } catch (err) {
    return next(err);
  }
});

// GET /api/players/:id — Full NBA 2K Player Profile + Career Matrix + Duo Chemistry + H2H
router.get('/:id', async (req, res, next) => {
  try {
    const player = await Player.findById(req.params.id).lean();
    if (!player) {
      return res.status(404).json({ message: 'Player not found.' });
    }

    const [careerMatrix, chemistryAndH2H, clubRecords] = await Promise.all([
      computePlayerCareerMatrix(player._id),
      computePlayerChemistryAndH2H(player._id),
      computeClubRecordsAndStreaks(),
    ]);

    const playerForm = clubRecords.playerFormById?.[String(player._id)] || {
      recentForm: [],
      currentStreak: { type: null, count: 0 },
      longestWinStreak: 0,
      careerHighs: {},
    };

    return res.json({
      player: enrichPlayer(player),
      careerMatrix,
      duoChemistry: chemistryAndH2H.duoChemistry,
      headToHead: chemistryAndH2H.headToHead,
      recentForm: playerForm.recentForm || [],
      currentStreak: playerForm.currentStreak || { type: null, count: 0 },
      longestWinStreak: playerForm.longestWinStreak || 0,
      careerHighs: playerForm.careerHighs || {},
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/players — Admin create player
router.post('/', requireAuth, requireAdmin, validateBody(playerSchema), async (req, res, next) => {
  try {
    const payload = { ...req.body };
    const ratingNote = payload.ratingNote || 'Initial evaluation';
    delete payload.ratingNote;

    if (!payload.attributes) {
      payload.attributes = buildEmptyAttributes();
    }

    const doc = new Player(payload);
    await doc.validate();

    // Trigger pre-save calculation and log initial ratingHistory if evaluated
    await doc.save();
    if (doc.isEvaluated && typeof doc.ovr === 'number' && doc.ratingHistory.length === 0) {
      doc.ratingHistory.push({
        date: new Date(),
        ovr: doc.ovr,
        source: 'manual',
        note: ratingNote,
      });
      await doc.save();
    }

    return res.status(201).json({ player: enrichPlayer(doc.toObject()) });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/players/:id — Admin update player, 37 attributes, TBE status, badges, tier
router.put('/:id', requireAuth, requireAdmin, validateBody(playerSchema), async (req, res, next) => {
  try {
    const doc = await Player.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Player not found.' });
    }

    const prevOvr = doc.ovr;
    const prevEvaluated = doc.isEvaluated;
    const { ratingNote, ...updates } = req.body;

    // If marked as TBE (!isEvaluated), preserve or reset attributes cleanly if requested
    Object.assign(doc, updates);
    if (updates.attributes) {
      doc.attributes = updates.attributes;
      doc.markModified('attributes');
    }

    await doc.save();

    // Automatically append ratingHistory when OVR changes or player becomes evaluated
    if (
      doc.isEvaluated &&
      typeof doc.ovr === 'number' &&
      (!prevEvaluated || prevOvr !== doc.ovr || ratingNote)
    ) {
      doc.ratingHistory.push({
        date: new Date(),
        ovr: doc.ovr,
        source: doc.evaluationMode === 'stats_assisted' ? 'stats_auto' : 'manual',
        note: ratingNote || (prevEvaluated ? `Adjusted OVR (${prevOvr ?? 'TBE'} → ${doc.ovr})` : 'First OVR evaluation'),
      });
      await doc.save();
    }

    return res.json({ player: enrichPlayer(doc.toObject()) });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/players/:id — Admin delete player
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const deleted = await Player.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Player not found.' });
    }
    return res.json({ message: 'Player deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

// POST /api/players/:id/suggest-ovr — Stub for Stats-Assisted OVR suggestion
router.post('/:id/suggest-ovr', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const result = await suggestRatingsFromStats(req.params.id);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

/**
 * FUTURE CLAIM PROFILE SELF-EDIT STUB (v2 Ready):
 * Role `'player'` (linked to this player via `claimedByUserId` / `linkedPlayerId`)
 * may ONLY edit personal fields: `bio`, `avatarUrl`, `socialLinks`, `preferredHand`, `shoeSize`.
 * All 37 NBA 2K attributes, `ovr`, `badges`, `memberTier`, and match stats are strictly
 * managed by Admin or the automated stats engine.
 */
router.patch('/:id/self-profile', requireAuth, requireClaimedPlayerOrAdmin, async (req, res, next) => {
  try {
    const ALLOWED_SELF_FIELDS = ['bio', 'avatarUrl', 'socialLinks', 'preferredHand', 'shoeSize'];
    const forbiddenAttempt = Object.keys(req.body || {}).filter(
      (key) => !ALLOWED_SELF_FIELDS.includes(key)
    );

    if (forbiddenAttempt.length > 0 && req.user.role !== 'admin') {
      return res.status(403).json({
        message: `Claimed players can only update personal fields (${ALLOWED_SELF_FIELDS.join(', ')}). Ratings, OVR, badges, and tiers are Admin-only.`,
      });
    }

    const doc = await Player.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Player not found.' });

    for (const field of ALLOWED_SELF_FIELDS) {
      if (req.body[field] !== undefined) {
        doc[field] = req.body[field];
      }
    }
    await doc.save();
    return res.json({ player: enrichPlayer(doc.toObject()) });
  } catch (err) {
    return next(err);
  }
});

export default router;
