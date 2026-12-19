import express from 'express';
import { Tournament } from '../models/Tournament.js';
import { Match } from '../models/Match.js';
import { Player } from '../models/Player.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/errorHandler.js';
import { tournamentCreateSchema } from '../validators/schemas.js';
import {
  generate2v2IndividualMatches,
  generateRoundRobinMatches,
  generateSingleElimMatches,
  initializeKotcSession,
} from '../services/kotcAndScheduleService.js';
import { computeTournamentStandings } from '../services/statsService.js';

const router = express.Router();

async function buildAutoMatchesForTournament(tournament) {
  const players = await Player.find({}).lean();
  const playersMap = new Map(players.map((p) => [String(p._id), p]));

  if (tournament.format === '2v2_individual') {
    return generate2v2IndividualMatches(tournament, playersMap);
  }

  if (tournament.format === 'kotc') {
    const queueIds =
      tournament.kotcConfig?.initialQueuePlayerIds?.length > 0
        ? tournament.kotcConfig.initialQueuePlayerIds
        : tournament.rosterPlayerIds;
    if (!queueIds || queueIds.length < 2) {
      throw new Error('KOTC session requires at least 2–3 players in roster.');
    }
    const kotcInit = initializeKotcSession(
      queueIds,
      tournament.kotcConfig?.variant || '1v2_cutthroat',
      tournament.kotcConfig?.onScoreAction || null
    );
    return [
      {
        tournamentId: tournament._id,
        format: 'kotc',
        matchType: 'kotc_session',
        round: 1,
        roundLabel: 'KOTC Session 1',
        matchOrder: 1,
        status: 'scheduled',
        scoringConfig: tournament.scoringConfig,
        timerConfig: tournament.timerConfig,
        kotcConfig: {
          ...kotcInit.kotcConfig,
          winCondition: tournament.kotcConfig?.winCondition || 'target_score',
        },
        kotcState: kotcInit.kotcState,
        kotcStandings: kotcInit.kotcStandings,
        kotcEventLog: [],
      },
    ];
  }

  if (tournament.mode === 'single_elim') {
    return generateSingleElimMatches(tournament);
  }

  // Default to round_robin for 1v1, 2v2, 3v3
  return generateRoundRobinMatches(tournament);
}

// GET /api/tournaments
router.get('/', async (req, res, next) => {
  try {
    const { format, status } = req.query;
    const filter = {};
    if (format && format !== 'all') filter.format = format;
    if (status && status !== 'all') filter.status = status;

    const tournaments = await Tournament.find(filter)
      .sort({ startDate: -1, createdAt: -1 })
      .populate('rosterPlayerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier')
      .populate('entries.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier')
      .lean();

    const tIds = tournaments.map((t) => t._id);
    const matchCounts = await Match.aggregate([
      { $match: { tournamentId: { $in: tIds } } },
      {
        $group: {
          _id: '$tournamentId',
          totalMatches: { $sum: 1 },
          completedMatches: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          liveMatches: {
            $sum: { $cond: [{ $eq: ['$status', 'live'] }, 1, 0] },
          },
        },
      },
    ]);
    const countMap = new Map(matchCounts.map((c) => [String(c._id), c]));

    const enriched = tournaments.map((t) => ({
      ...t,
      matchSummary: countMap.get(String(t._id)) || {
        totalMatches: 0,
        completedMatches: 0,
        liveMatches: 0,
      },
    }));

    return res.json({ tournaments: enriched });
  } catch (err) {
    return next(err);
  }
});

// GET /api/tournaments/:id
router.get('/:id', async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id)
      .populate('rosterPlayerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier')
      .populate('entries.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier')
      .populate('awards.mvpPlayerId', 'fullName nickname jerseyNumber')
      .populate('awards.topScorerPlayerId', 'fullName nickname jerseyNumber')
      .populate('awards.championPlayerIds', 'fullName nickname jerseyNumber')
      .lean();

    if (!tournament) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }

    const [matches, allPlayers] = await Promise.all([
      Match.find({ tournamentId: tournament._id })
        .sort({ round: 1, matchOrder: 1 })
        .populate('sideA.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated')
        .populate('sideB.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated')
        .populate('kotcStandings.playerId', 'fullName nickname jerseyNumber primaryPosition')
        .populate('boxScore.playerId', 'fullName nickname jerseyNumber primaryPosition')
        .lean(),
      Player.find({}).lean(),
    ]);

    const playersMap = new Map(allPlayers.map((p) => [String(p._id), p]));
    const standings = computeTournamentStandings(tournament, matches, playersMap);

    return res.json({
      tournament,
      matches,
      standings,
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/tournaments — Admin create tournament (+ optional auto-schedule)
router.post(
  '/',
  requireAuth,
  requireAdmin,
  validateBody(tournamentCreateSchema),
  async (req, res, next) => {
    try {
      const { autoGenerateSchedule, ...data } = req.body;

      // Enforce KOTC smart default onScoreAction
      if (data.format === 'kotc') {
        const variant = data.kotcConfig?.variant || '1v2_cutthroat';
        const defaultAction = variant === '1v1_queue' ? 'stay_on_offense' : 'rotate_next';
        data.kotcConfig = {
          variant,
          onScoreAction: data.kotcConfig?.onScoreAction || defaultAction,
          winCondition: data.kotcConfig?.winCondition || 'target_score',
          initialQueuePlayerIds:
            data.kotcConfig?.initialQueuePlayerIds?.length > 0
              ? data.kotcConfig.initialQueuePlayerIds
              : data.rosterPlayerIds || [],
        };
      }

      const tournament = await Tournament.create(data);
      let createdMatches = [];

      if (autoGenerateSchedule) {
        const matchPayloads = await buildAutoMatchesForTournament(tournament);
        if (matchPayloads.length > 0) {
          createdMatches = await Match.insertMany(matchPayloads);
        }
      }

      return res.status(201).json({
        tournament,
        matchesCreated: createdMatches.length,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/tournaments/:id — Admin update tournament
router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const doc = await Tournament.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }

    const allowedFields = [
      'name',
      'description',
      'startDate',
      'endDate',
      'status',
      'mode',
      'scoringConfig',
      'timerConfig',
      'kotcConfig',
      'rosterPlayerIds',
      'entries',
      'awards',
    ];
    for (const f of allowedFields) {
      if (req.body[f] !== undefined) {
        doc[f] = req.body[f];
      }
    }

    await doc.save();
    return res.json({ tournament: doc });
  } catch (err) {
    return next(err);
  }
});

// POST /api/tournaments/:id/generate-schedule — Admin auto-generate matches
router.post('/:id/generate-schedule', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id);
    if (!tournament) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }

    const { replaceExisting = false } = req.body || {};
    const existingCount = await Match.countDocuments({ tournamentId: tournament._id });

    if (existingCount > 0 && tournament.format !== 'kotc' && !replaceExisting) {
      return res.status(400).json({
        message:
          'Schedule already exists for this tournament. Pass replaceExisting: true to regenerate.',
      });
    }

    if (replaceExisting && tournament.format !== 'kotc') {
      await Match.deleteMany({ tournamentId: tournament._id });
    }

    const payloads = await buildAutoMatchesForTournament(tournament);
    if (tournament.format === 'kotc' && existingCount > 0) {
      payloads[0].round = existingCount + 1;
      payloads[0].roundLabel = `KOTC Session ${existingCount + 1}`;
      payloads[0].matchOrder = existingCount + 1;
    }

    const created = await Match.insertMany(payloads);
    return res.status(201).json({
      message: `Generated ${created.length} match(es).`,
      matches: created,
    });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/tournaments/:id
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const deleted = await Tournament.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Tournament not found.' });
    }
    await Match.deleteMany({ tournamentId: deleted._id });
    return res.json({ message: 'Tournament and its matches deleted.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
