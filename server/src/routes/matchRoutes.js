import express from 'express';
import { Match } from '../models/Match.js';
import { normalizeBoxScoreEntry } from '../models/schemas/boxScoreSchema.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/errorHandler.js';
import { kotcActionSchema, timerActionSchema } from '../validators/schemas.js';
import { applyKotcEvent, initializeKotcSession } from '../services/kotcAndScheduleService.js';
import { applyTimerAction } from '../services/timerService.js';

const router = express.Router();

function populateMatchQuery(query) {
  return query
    .populate('tournamentId', 'name format mode status scoringConfig')
    .populate('sideA.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated')
    .populate('sideB.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated')
    .populate('kotcStandings.playerId', 'fullName nickname jerseyNumber primaryPosition')
    .populate('kotcState.offensePlayerId', 'fullName nickname jerseyNumber primaryPosition')
    .populate('kotcState.defenderPlayerIds', 'fullName nickname jerseyNumber primaryPosition')
    .populate('kotcState.queuePlayerIds', 'fullName nickname jerseyNumber primaryPosition')
    .populate('boxScore.playerId', 'fullName nickname jerseyNumber primaryPosition');
}

async function maybeAdvanceSingleElimWinner(matchDoc) {
  if (!matchDoc.tournamentId || matchDoc.status !== 'completed') return;
  const sA = Number(matchDoc.sideA?.score || 0);
  const sB = Number(matchDoc.sideB?.score || 0);
  if (sA === sB) return;

  const winningSide = sA > sB ? matchDoc.sideA : matchDoc.sideB;
  if (!winningSide?.entryId && (!winningSide?.playerIds || winningSide.playerIds.length === 0)) {
    return;
  }

  // Check if tournament is single_elim and has a next round match with TBD slot
  const roundMatches = await Match.find({
    tournamentId: matchDoc.tournamentId,
    round: matchDoc.round,
  })
    .sort({ matchOrder: 1 })
    .lean();

  const nextRoundMatches = await Match.find({
    tournamentId: matchDoc.tournamentId,
    round: matchDoc.round + 1,
  }).sort({ matchOrder: 1 });

  if (nextRoundMatches.length === 0) return;

  const idxInRound = roundMatches.findIndex((m) => String(m._id) === String(matchDoc._id));
  if (idxInRound < 0) return;

  const targetMatchIdx = Math.floor(idxInRound / 2);
  const targetSlot = idxInRound % 2 === 0 ? 'sideA' : 'sideB';
  const targetMatch = nextRoundMatches[targetMatchIdx];
  if (!targetMatch || targetMatch.status === 'completed') return;

  targetMatch[targetSlot] = {
    entryId: winningSide.entryId,
    name: winningSide.name,
    playerIds: winningSide.playerIds,
    score: targetMatch[targetSlot]?.score || 0,
  };
  await targetMatch.save();
}

// GET /api/matches
router.get('/', async (req, res, next) => {
  try {
    const { tournamentId, format, status, limit = 50 } = req.query;
    const filter = {};
    if (tournamentId) filter.tournamentId = tournamentId;
    if (format && format !== 'all') filter.format = format;
    if (status && status !== 'all') filter.status = status;

    const matches = await populateMatchQuery(
      Match.find(filter)
        .sort({ playedAt: -1, round: 1, matchOrder: 1 })
        .limit(Number(limit))
    ).lean();

    return res.json({ matches });
  } catch (err) {
    return next(err);
  }
});

// GET /api/matches/:id
router.get('/:id', async (req, res, next) => {
  try {
    const match = await populateMatchQuery(Match.findById(req.params.id)).lean();
    if (!match) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    return res.json({ match });
  } catch (err) {
    return next(err);
  }
});

// POST /api/matches — Admin create internal match
router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const payload = { ...req.body };
    const pointSystem = payload.scoringConfig?.pointSystem || '1_2';

    if (payload.format === 'kotc') {
      payload.matchType = 'kotc_session';
      if (!payload.kotcStandings || payload.kotcStandings.length === 0) {
        const playerIds = payload.rosterPlayerIds || payload.kotcPlayerIds || [];
        const init = initializeKotcSession(
          playerIds,
          payload.kotcConfig?.variant || '1v2_cutthroat',
          payload.kotcConfig?.onScoreAction || null
        );
        payload.kotcConfig = {
          ...init.kotcConfig,
          winCondition: payload.kotcConfig?.winCondition || 'target_score',
        };
        payload.kotcState = init.kotcState;
        payload.kotcStandings = init.kotcStandings;
        payload.kotcEventLog = [];
      }
    }

    if (Array.isArray(payload.boxScore)) {
      payload.boxScore = payload.boxScore.map((b) => normalizeBoxScoreEntry(b, pointSystem));
    }

    if (payload.status === 'completed' && payload.format !== 'kotc') {
      const sA = Number(payload.sideA?.score || 0);
      const sB = Number(payload.sideB?.score || 0);
      payload.winnerSide = sA > sB ? 'A' : sB > sA ? 'B' : 'D';
      payload.winnerEntryId =
        sA > sB ? payload.sideA?.entryId || null : sB > sA ? payload.sideB?.entryId || null : null;
    }

    const created = await Match.create(payload);
    if (created.status === 'completed') {
      await maybeAdvanceSingleElimWinner(created);
    }

    const populated = await populateMatchQuery(Match.findById(created._id)).lean();
    return res.status(201).json({ match: populated });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/matches/:id — Admin update scores, 1-2/2-3 toggle, boxScore, KOTC summary, status
router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const doc = await Match.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Match not found.' });
    }

    const updatable = [
      'status',
      'playedAt',
      'round',
      'roundLabel',
      'matchOrder',
      'videoUrl',
      'notes',
      'scoringConfig',
      'timerConfig',
      'sideA',
      'sideB',
      'periodScores',
      'mvpPlayerId',
      'kotcConfig',
      'kotcState',
      'kotcStandings',
      'teamBoxTotals',
      'oppBoxTotals',
    ];

    for (const key of updatable) {
      if (req.body[key] !== undefined) {
        doc[key] = req.body[key];
      }
    }

    const pointSystem = doc.scoringConfig?.pointSystem || '1_2';
    if (Array.isArray(req.body.boxScore)) {
      doc.boxScore = req.body.boxScore.map((b) => normalizeBoxScoreEntry(b, pointSystem));
    }

    if (doc.status === 'completed' && doc.format !== 'kotc') {
      const sA = Number(doc.sideA?.score || 0);
      const sB = Number(doc.sideB?.score || 0);
      doc.winnerSide = sA > sB ? 'A' : sB > sA ? 'B' : 'D';
      doc.winnerEntryId =
        sA > sB ? doc.sideA?.entryId || null : sB > sA ? doc.sideB?.entryId || null : null;
    }

    // Pause clock automatically when marking match completed
    if (doc.status === 'completed' && doc.timerState?.isRunning) {
      applyTimerAction(doc, { action: 'pause' });
    }

    await doc.save();
    if (doc.status === 'completed') {
      await maybeAdvanceSingleElimWinner(doc);
    }

    const populated = await populateMatchQuery(Match.findById(doc._id)).lean();
    return res.json({ match: populated });
  } catch (err) {
    return next(err);
  }
});

// POST /api/matches/:id/timer — Timestamp-accurate clock control
router.post(
  '/:id/timer',
  requireAuth,
  requireAdmin,
  validateBody(timerActionSchema),
  async (req, res, next) => {
    try {
      const doc = await Match.findById(req.params.id);
      if (!doc) {
        return res.status(404).json({ message: 'Match not found.' });
      }
      applyTimerAction(doc, req.body);
      await doc.save();
      const populated = await populateMatchQuery(Match.findById(doc._id)).lean();
      return res.json({ match: populated });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/matches/:id/kotc-action — Live KOTC Controller (Score / Rebound / OOB / Undo)
router.post(
  '/:id/kotc-action',
  requireAuth,
  requireAdmin,
  validateBody(kotcActionSchema),
  async (req, res, next) => {
    try {
      const doc = await Match.findById(req.params.id);
      if (!doc) {
        return res.status(404).json({ message: 'Match not found.' });
      }
      if (doc.format !== 'kotc' && doc.matchType !== 'kotc_session') {
        return res.status(400).json({ message: 'This match is not a KOTC session.' });
      }
      if (doc.status === 'scheduled' && req.body.type !== 'undo') {
        doc.status = 'live';
      }

      const meta = applyKotcEvent(doc, req.body);
      await doc.save();

      const populated = await populateMatchQuery(Match.findById(doc._id)).lean();
      return res.json({
        match: populated,
        targetReachedBy: meta.targetReachedBy || null,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/matches/:id
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const deleted = await Match.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Match not found.' });
    }
    return res.json({ message: 'Match deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
