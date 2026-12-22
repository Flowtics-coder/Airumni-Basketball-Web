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
import {
  computeTournamentPodium,
  computeTournamentStandings,
  syncTournamentCompletionAndAwards,
} from '../services/statsService.js';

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
    const variant = tournament.kotcConfig?.variant || '1v2_cutthroat';
    const minPlayers = variant === '1v1_queue' ? 2 : 3;
    const uniqueQueueIds = [...new Set((queueIds || []).map((id) => String(id)).filter(Boolean))];
    if (uniqueQueueIds.length < minPlayers) {
      const err = new Error(
        variant === '1v1_queue'
          ? 'KOTC 1v1 Queue requires at least 2 distinct players.'
          : 'KOTC 1v2 Cutthroat requires at least 3 distinct players.'
      );
      err.statusCode = 400;
      throw err;
    }
    const kotcInit = initializeKotcSession(
      uniqueQueueIds,
      variant,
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
      .populate('rosterPlayerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier avatarUrl')
      .populate('entries.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier avatarUrl')
      .populate('awards.championPlayerIds', 'fullName nickname jerseyNumber primaryPosition avatarUrl')
      .populate('awards.podium.playerIds', 'fullName nickname jerseyNumber primaryPosition avatarUrl')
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

// GET /api/tournaments/champions — Dedicated Hall of Champions grouped by format + ring leaders
router.get('/champions', async (req, res, next) => {
  try {
    const { format } = req.query;
    const filter = { status: 'completed' };
    if (format && format !== 'all') {
      filter.format = format;
    }

    const [completedTournaments, allPlayers] = await Promise.all([
      Tournament.find(filter)
        .sort({ endDate: -1, updatedAt: -1, startDate: -1 })
        .populate('rosterPlayerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated avatarUrl')
        .populate('entries.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated avatarUrl')
        .populate('awards.championPlayerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated avatarUrl')
        .populate('awards.podium.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated avatarUrl')
        .populate('awards.mvpPlayerId', 'fullName nickname jerseyNumber avatarUrl')
        .lean(),
      Player.find({})
        .select('fullName nickname jerseyNumber primaryPosition ovr isEvaluated avatarUrl memberTier')
        .lean(),
    ]);

    const playersMap = new Map(allPlayers.map((p) => [String(p._id), p]));

    const resolvePlayerObj = (pOrId) => {
      if (!pOrId) return null;
      if (typeof pOrId === 'object' && pOrId.fullName) return pOrId;
      return playersMap.get(String(pOrId)) || null;
    };

    const hydrated = [];
    for (const tr of completedTournaments) {
      let podium = tr.awards?.podium || [];
      // Dynamic fallback for legacy completed tournaments without persisted podium
      if (podium.length === 0) {
        const tMatches = await Match.find({ tournamentId: tr._id })
          .sort({ round: 1, matchOrder: 1 })
          .lean();
        podium = computeTournamentPodium(tr, tMatches, playersMap).map((slot) => ({
          ...slot,
          playerIds: (slot.playerIds || []).map(resolvePlayerObj).filter(Boolean),
        }));
      }

      const champSlot = podium.find((s) => s.rank === 1) || null;
      const championName = tr.awards?.championName || champSlot?.name || '';
      const championPlayers =
        tr.awards?.championPlayerIds?.length > 0
          ? tr.awards.championPlayerIds.map(resolvePlayerObj).filter(Boolean)
          : (champSlot?.playerIds || []).map(resolvePlayerObj).filter(Boolean);

      if (!championName && championPlayers.length === 0) continue;

      hydrated.push({
        _id: tr._id,
        name: tr.name,
        format: tr.format,
        mode: tr.mode,
        startDate: tr.startDate,
        endDate: tr.endDate || tr.updatedAt,
        scoringConfig: tr.scoringConfig,
        championName:
          championName || championPlayers.map((p) => p.nickname || p.fullName).join(' & '),
        championRecord: champSlot?.recordLabel || '',
        championPlayers,
        podium: podium.map((s) => ({
          rank: s.rank,
          name: s.name,
          recordLabel: s.recordLabel || '',
          players: (s.playerIds || []).map(resolvePlayerObj).filter(Boolean),
        })),
        mvp: tr.awards?.mvpPlayerId || null,
      });
    }

    const byFormat = {
      '1v1': [],
      '2v2': [],
      '3v3': [],
      kotc: [],
      '2v2_individual': [],
    };
    const titleCountsMap = new Map();

    for (const item of hydrated) {
      if (item.format in byFormat) {
        byFormat[item.format].push(item);
      }
      for (const p of item.championPlayers || []) {
        const pid = String(p._id);
        if (!titleCountsMap.has(pid)) {
          titleCountsMap.set(pid, {
            playerId: pid,
            fullName: p.fullName,
            nickname: p.nickname || '',
            jerseyNumber: p.jerseyNumber ?? null,
            primaryPosition: p.primaryPosition || null,
            avatarUrl: p.avatarUrl || '',
            totalTitles: 0,
            byFormat: {},
          });
        }
        const entry = titleCountsMap.get(pid);
        entry.totalTitles += 1;
        entry.byFormat[item.format] = (entry.byFormat[item.format] || 0) + 1;
      }
    }

    const playerTitles = [...titleCountsMap.values()].sort(
      (a, b) => b.totalTitles - a.totalTitles || a.fullName.localeCompare(b.fullName, 'vi')
    );

    return res.json({
      totalChampionships: hydrated.length,
      champions: hydrated,
      byFormat,
      playerTitles,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/tournaments/:id
router.get('/:id', async (req, res, next) => {
  try {
    const tournament = await Tournament.findById(req.params.id)
      .populate('rosterPlayerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier avatarUrl')
      .populate('entries.playerIds', 'fullName nickname jerseyNumber primaryPosition ovr isEvaluated memberTier avatarUrl')
      .populate('awards.mvpPlayerId', 'fullName nickname jerseyNumber avatarUrl')
      .populate('awards.topScorerPlayerId', 'fullName nickname jerseyNumber avatarUrl')
      .populate('awards.championPlayerIds', 'fullName nickname jerseyNumber primaryPosition avatarUrl')
      .populate('awards.podium.playerIds', 'fullName nickname jerseyNumber primaryPosition avatarUrl')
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

    let podium = [];
    if (tournament.status === 'completed') {
      if (tournament.awards?.podium?.length > 0) {
        podium = tournament.awards.podium.map((slot) => ({
          rank: slot.rank,
          entryId: slot.entryId || null,
          name: slot.name,
          recordLabel: slot.recordLabel || '',
          players: (slot.playerIds || [])
            .map((p) => (typeof p === 'object' && p.fullName ? p : playersMap.get(String(p))))
            .filter(Boolean),
        }));
      } else {
        podium = computeTournamentPodium(tournament, matches, playersMap).map((slot) => ({
          rank: slot.rank,
          entryId: slot.entryId || null,
          name: slot.name,
          recordLabel: slot.recordLabel || '',
          players: (slot.playerIds || []).map((id) => playersMap.get(String(id))).filter(Boolean),
        }));
      }
    }

    return res.json({
      tournament,
      matches,
      standings,
      podium,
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

      // Deduplicate rosterPlayerIds & enforce canonical mode for special formats
      if (Array.isArray(data.rosterPlayerIds)) {
        data.rosterPlayerIds = [...new Set(data.rosterPlayerIds.map(String))];
      }
      if (data.format === '2v2_individual') {
        data.mode = 'rotating_pairs';
      } else if (data.format === 'kotc') {
        data.mode = 'kotc_session';
      }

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
              ? [...new Set(data.kotcConfig.initialQueuePlayerIds.map(String))]
              : data.rosterPlayerIds || [],
        };
      }

      const tournament = await Tournament.create(data);
      let createdMatches = [];

      if (autoGenerateSchedule) {
        try {
          const matchPayloads = await buildAutoMatchesForTournament(tournament);
          if (matchPayloads.length > 0) {
            createdMatches = await Match.insertMany(matchPayloads);
          }
        } catch (schedErr) {
          // Roll back newly created tournament so no orphaned empty tournament remains on error
          await Tournament.findByIdAndDelete(tournament._id);
          if (!schedErr.statusCode) schedErr.statusCode = 400;
          throw schedErr;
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

    if (req.body.status === 'completed') {
      await syncTournamentCompletionAndAwards(doc._id, { forceMode: 'complete' });
    } else if (req.body.status === 'ongoing' || req.body.status === 'upcoming') {
      await syncTournamentCompletionAndAwards(doc._id, { forceMode: 'reopen' });
    }

    const fresh = await Tournament.findById(doc._id).lean();
    return res.json({ tournament: fresh || doc });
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
