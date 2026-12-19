import express from 'express';
import { FriendlyMatch } from '../models/FriendlyMatch.js';
import { normalizeBoxScoreEntry } from '../models/schemas/boxScoreSchema.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/errorHandler.js';
import { timerActionSchema } from '../validators/schemas.js';
import { applyTimerAction } from '../services/timerService.js';

const router = express.Router();

function populateFriendly(query) {
  return query
    .populate('ourTeam.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated')
    .populate('mvpRef.playerId', 'fullName nickname jerseyNumber')
    .populate('boxScore.playerId', 'fullName nickname jerseyNumber primaryPosition');
}

function buildFriendlyOverview(matches) {
  const completed = matches.filter((m) => m.status === 'completed');

  const calcSplit = (list) => {
    let w = 0;
    let l = 0;
    let d = 0;
    let pf = 0;
    let pa = 0;
    for (const m of list) {
      const our = Number(m.ourTeam?.score || 0);
      const opp = Number(m.opponent?.score || 0);
      pf += our;
      pa += opp;
      if (our > opp) w += 1;
      else if (our < opp) l += 1;
      else d += 1;
    }
    const gp = list.length;
    return {
      gp,
      w,
      l,
      d,
      winPct: gp > 0 ? Math.round((w / gp) * 1000) / 10 : 0,
      avgPf: gp > 0 ? Math.round((pf / gp) * 10) / 10 : 0,
      avgPa: gp > 0 ? Math.round((pa / gp) * 10) / 10 : 0,
      totalPf: pf,
      totalPa: pa,
      diff: pf - pa,
    };
  };

  // Opponent Head-to-Head History grouped by normalizedName
  const oppMap = new Map();
  for (const m of completed) {
    const norm = (m.opponent?.normalizedName || m.opponent?.name || 'unknown').trim().toLowerCase();
    if (!oppMap.has(norm)) {
      oppMap.set(norm, {
        normalizedName: norm,
        name: m.opponent?.name || 'Opponent',
        colorHex: m.opponent?.colorHex || '#EF4444',
        logoUrl: m.opponent?.logoUrl || '',
        gp: 0,
        w: 0,
        l: 0,
        d: 0,
        pf: 0,
        pa: 0,
        lastPlayedAt: m.playedAt,
      });
    }
    const entry = oppMap.get(norm);
    const our = Number(m.ourTeam?.score || 0);
    const opp = Number(m.opponent?.score || 0);
    entry.gp += 1;
    entry.pf += our;
    entry.pa += opp;
    if (our > opp) entry.w += 1;
    else if (our < opp) entry.l += 1;
    else entry.d += 1;
    if (new Date(m.playedAt) > new Date(entry.lastPlayedAt)) {
      entry.lastPlayedAt = m.playedAt;
    }
  }

  return {
    overall: calcSplit(completed),
    by5v5: calcSplit(completed.filter((m) => m.format === '5v5')),
    by4v4: calcSplit(completed.filter((m) => m.format === '4v4')),
    by3v3: calcSplit(completed.filter((m) => m.format === '3v3')),
    opponentHistory: [...oppMap.values()].sort((a, b) => b.gp - a.gp || b.w - a.w),
  };
}

// GET /api/friendlies
router.get('/', async (req, res, next) => {
  try {
    const { format, opponent, status } = req.query;
    const filter = {};
    if (format && format !== 'all') filter.format = format;
    if (status && status !== 'all') filter.status = status;
    if (opponent && opponent !== 'all') {
      filter['opponent.normalizedName'] = opponent.trim().toLowerCase();
    }

    const [matches, allMatchesForSummary] = await Promise.all([
      populateFriendly(FriendlyMatch.find(filter).sort({ playedAt: -1 })).lean(),
      FriendlyMatch.find({}).sort({ playedAt: -1 }).lean(),
    ]);

    return res.json({
      matches,
      summary: buildFriendlyOverview(allMatchesForSummary),
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/friendlies/:id
router.get('/:id', async (req, res, next) => {
  try {
    const match = await populateFriendly(FriendlyMatch.findById(req.params.id)).lean();
    if (!match) {
      return res.status(404).json({ message: 'Friendly match not found.' });
    }
    return res.json({ match });
  } catch (err) {
    return next(err);
  }
});

// POST /api/friendlies — Admin create friendly match
router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const payload = { ...req.body };
    const defaultPtSys = payload.format === '5v5' ? '2_3' : '1_2';
    const pointSystem = payload.scoringConfig?.pointSystem || defaultPtSys;

    if (!payload.scoringConfig) {
      payload.scoringConfig = {
        pointSystem,
        targetScore: payload.format === '3v3' || payload.format === '4v4' ? 21 : null,
        winByTwo: false,
      };
    }

    if (Array.isArray(payload.boxScore)) {
      payload.boxScore = payload.boxScore.map((b) => normalizeBoxScoreEntry(b, pointSystem));
    }

    const created = await FriendlyMatch.create(payload);
    const populated = await populateFriendly(FriendlyMatch.findById(created._id)).lean();
    return res.status(201).json({ match: populated });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/friendlies/:id — Admin update friendly match
router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const doc = await FriendlyMatch.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Friendly match not found.' });
    }

    const fields = [
      'title',
      'format',
      'playedAt',
      'location',
      'status',
      'scoringConfig',
      'timerConfig',
      'ourTeam',
      'opponent',
      'periodScores',
      'mvpRef',
      'teamBoxTotals',
      'oppBoxTotals',
      'videoUrl',
      'notes',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        doc[f] = req.body[f];
      }
    }

    const pointSystem =
      doc.scoringConfig?.pointSystem || (doc.format === '5v5' ? '2_3' : '1_2');
    if (Array.isArray(req.body.boxScore)) {
      doc.boxScore = req.body.boxScore.map((b) => normalizeBoxScoreEntry(b, pointSystem));
    }

    if (doc.status === 'completed' && doc.timerState?.isRunning) {
      applyTimerAction(doc, { action: 'pause' });
    }

    await doc.save();
    const populated = await populateFriendly(FriendlyMatch.findById(doc._id)).lean();
    return res.json({ match: populated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/friendlies/:id/timer — Live timestamp clock for Friendlies
router.post(
  '/:id/timer',
  requireAuth,
  requireAdmin,
  validateBody(timerActionSchema),
  async (req, res, next) => {
    try {
      const doc = await FriendlyMatch.findById(req.params.id);
      if (!doc) {
        return res.status(404).json({ message: 'Friendly match not found.' });
      }
      applyTimerAction(doc, req.body);
      await doc.save();
      const populated = await populateFriendly(FriendlyMatch.findById(doc._id)).lean();
      return res.json({ match: populated });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/friendlies/:id
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const deleted = await FriendlyMatch.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Friendly match not found.' });
    }
    return res.json({ message: 'Friendly match deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
