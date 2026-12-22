import express from 'express';
import { Player } from '../models/Player.js';
import { calculateRadarAxes, getOvrTier } from '../services/ovrEngine.js';
import {
  aggregateLeaderboardStats,
  computeClubRecordsAndStreaks,
  computeDashboardSummary,
  computeDirectH2H,
  computePlayerCareerMatrix,
} from '../services/statsService.js';

const router = express.Router();

// GET /api/stats/dashboard — Home Dashboard aggregated payload
router.get('/dashboard', async (_req, res, next) => {
  try {
    const summary = await computeDashboardSummary();
    return res.json(summary);
  } catch (err) {
    return next(err);
  }
});

// GET /api/stats/records — Club Records (Single-Game Highs, Milestones) & Squad Hot Streaks
router.get('/records', async (_req, res, next) => {
  try {
    const data = await computeClubRecordsAndStreaks();
    return res.json({
      singleGameRecords: data.singleGameRecords,
      clubMilestones: data.clubMilestones,
      hotStreaks: data.hotStreaks,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/stats/leaderboard — Dedicated Analytics Center (/stats)
router.get('/leaderboard', async (req, res, next) => {
  try {
    const {
      view = 'averages', // 'totals' | 'averages'
      rate = 'per_game', // 'per_game' | 'per_36' | 'per_100_poss'
      mode = 'all',
      tiers = 'core,official,unofficial,retired',
      includeGuests = 'false',
      dateFrom = '',
      dateTo = '',
      minGames = '0',
      minFga = '0',
    } = req.query;

    let rateMode = 'averages';
    if (view === 'totals') {
      rateMode = 'totals';
    } else if (rate === 'per_36') {
      rateMode = 'per_36';
    } else if (rate === 'per_100_poss') {
      rateMode = 'per_100_poss';
    }

    const memberTiers = tiers
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const rows = await aggregateLeaderboardStats({
      mode,
      rateMode,
      memberTiers,
      includeGuests: includeGuests === 'true',
      dateFrom: dateFrom || null,
      dateTo: dateTo || null,
      minGames: Number(minGames) || 0,
      minFga: Number(minFga) || 0,
    });

    const hasTimedMinutes = rows.some((r) => r.minutesSec > 0);

    return res.json({
      view,
      rate,
      mode,
      hasTimedMinutes,
      rows,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/stats/player/:id/modes — Expandable all-modes drawer on /stats
router.get('/player/:id/modes', async (req, res, next) => {
  try {
    if (String(req.params.id).startsWith('guest:')) {
      return res.json({ matrix: {} });
    }
    const matrix = await computePlayerCareerMatrix(req.params.id);
    return res.json({ matrix });
  } catch (err) {
    return next(err);
  }
});

// GET /api/stats/compare?playerA=...&playerB=... — Side-by-side NBA 2K + Stats + H2H comparison
router.get('/compare', async (req, res, next) => {
  try {
    const { playerA, playerB } = req.query;
    if (!playerA || !playerB) {
      return res.status(400).json({ message: 'Both playerA and playerB IDs are required.' });
    }

    const [docA, docB, matrixA, matrixB, h2h] = await Promise.all([
      Player.findById(playerA).lean(),
      Player.findById(playerB).lean(),
      computePlayerCareerMatrix(playerA),
      computePlayerCareerMatrix(playerB),
      computeDirectH2H(playerA, playerB),
    ]);

    if (!docA || !docB) {
      return res.status(404).json({ message: 'One or both players not found.' });
    }

    const formatPlayer = (p) => {
      const isEval = Boolean(p.isEvaluated && p.ovr !== null);
      return {
        ...p,
        ovr: isEval ? p.ovr : null,
        ovrTier: getOvrTier(p.ovr, isEval),
        radarAxes: calculateRadarAxes(p.attributes, isEval),
      };
    };

    return res.json({
      playerA: formatPlayer(docA),
      playerB: formatPlayer(docB),
      matrixA,
      matrixB,
      h2h,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
