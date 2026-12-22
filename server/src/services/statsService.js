/**
 * Airumni Dynamic NBA Advanced Analytics Engine (`statsService.js`)
 *
 * Core Principles:
 * 1. NEVER average single-game percentages. Every derived percentage/ratio is computed
 *    from Sum(Numerators) / Sum(Denominators).
 * 2. Point-system normalization (`1_2` vs `2_3`):
 *    - Actual `PTS` & `PPG` reflect real points scored.
 *    - `eqPTS` normalizes `1_2` games to NBA `2_3` scale (`2*insideFgm + 3*outsideFgm + ftm`)
 *      strictly for fair `TS%` comparison across All-Time mixed modes.
 * 3. Safe denominators:
 *    - `gp`: completed games played.
 *    - `trackedGames`: games with actual personal scoring/boxScore tracked (quick score-only
 *      matches never dilute PPG/RPG/APG with fake 0s).
 *    - `2v2_individual`: team score assigned to individuals (`teamAssignedPF`, `teamAssignedPA`)
 *      is strictly separated from personal `pts` in Box Score.
 * 4. Dynamic Court Size `N` (1, 2, 3, or 5) instead of hardcoded 5 for `USG%`, `AST%`,
 *    `OREB%`, `DREB%`, `TRB%`, `STL%`, `BLK%`.
 */

import { Player } from '../models/Player.js';
import { Match } from '../models/Match.js';
import { FriendlyMatch } from '../models/FriendlyMatch.js';
import { Tournament } from '../models/Tournament.js';
import {
  hasRecordedMatchBoxScore,
  hasTrackedPlayerRow,
} from '../models/schemas/boxScoreSchema.js';

export const STAT_MODES = [
  'all',
  'all_internal',
  'all_friendlies',
  '1v1',
  '2v2',
  '3v3',
  'kotc',
  '2v2_individual',
  'friendly_5v5',
  'friendly_4v4',
  'friendly_3v3',
];

function getCourtSizeN(modeKey) {
  switch (modeKey) {
    case '1v1':
    case 'kotc':
      return 1;
    case '2v2':
    case '2v2_individual':
      return 2;
    case '3v3':
    case 'friendly_3v3':
      return 3;
    case 'friendly_4v4':
      return 4;
    case 'friendly_5v5':
      return 5;
    default:
      return 5;
  }
}

function safeDiv(num, den, multiplier = 1) {
  if (den === null || den === undefined || den <= 0 || Number.isNaN(den)) return null;
  if (num === null || num === undefined || Number.isNaN(num)) return null;
  return (num / den) * multiplier;
}

function roundStat(val, decimals = 1) {
  if (val === null || val === undefined || Number.isNaN(val) || !Number.isFinite(val)) return null;
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

function createEmptyAccumulator(identity) {
  return {
    ...identity,
    gp: 0,
    w: 0,
    l: 0,
    d: 0,

    // Safe denominator trackers
    trackedGames: 0,
    trackedRebGames: 0,
    trackedAstGames: 0,
    trackedDefGames: 0,
    trackedPlusMinusGames: 0,
    timedGames: 0,
    shotSplitGames: 0,
    hustleGames: 0,

    // Time & Possessions
    minutesSec: 0,
    playerPossSum: 0,
    hasPlayerPoss: false,

    // Scoring & Shooting Sums
    pts: 0,
    eqPtsForTs: 0,
    fgaForTs: 0,
    ftaForTs: 0,

    fgm: 0,
    fga: 0,
    insideFgm: 0,
    insideFga: 0,
    outsideFgm: 0,
    outsideFga: 0,
    ftm: 0,
    fta: 0,

    // Traditional Sums
    oreb: 0,
    dreb: 0,
    reb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    blka: 0,
    tov: 0,
    pf: 0,
    fd: 0,
    plusMinus: 0,

    // Milestones & Game Impact
    dd2: 0,
    td3: 0,
    gmScSum: 0,
    gmScGames: 0,
    effSum: 0,
    effGames: 0,

    // 2v2_individual strictly separated team-assigned points
    assignedGames: 0,
    teamAssignedPF: 0,
    teamAssignedPA: 0,

    // KOTC specific totals
    kotcSessions: 0,
    kotcPoints: 0,
    kotcRebounds: 0,
    kotcTurnoversOrOob: 0,
    kotcMaxStreak: 0,
    kotcTurnsPlayed: 0,

    // Hustle & Misc Sums
    ptsFastBreak: 0,
    ptsOffTurnovers: 0,
    ptsInPaint: 0,
    ptsSecondChance: 0,
    deflections: 0,
    looseBallsRecovered: 0,
    chargesDrawn: 0,
    screenAssists: 0,
    contestedShots2pt: 0,
    contestedShots3pt: 0,
    boxOuts: 0,

    // Advanced Team/Minute Dependent Numerators & Denominators (weighted by dynamic N per game)
    usgPlayerPlays: 0,
    usgTeamPlaysOnCourt: 0,
    astPlayerAst: 0,
    astTeamTeammateFgmOnCourt: 0,
    orebPlayer: 0,
    orebAvailableOnCourt: 0,
    drebPlayer: 0,
    drebAvailableOnCourt: 0,
    trbPlayer: 0,
    trbAvailableOnCourt: 0,
    stlPlayer: 0,
    stlOppPossOnCourt: 0,
    blkPlayer: 0,
    blkOppInsideFgaOnCourt: 0,

    ortgTeamPtsOnCourt: 0,
    ortgTeamPossOnCourt: 0,
    drtgOppPtsOnCourt: 0,
    drtgOppPossOnCourt: 0,

    piePlayerNum: 0,
    pieGameDen: 0,
  };
}

function buildTeamTotalsFromBoxScores(boxRows = [], teamScore = null, defaultMinutesSec = null) {
  if (!boxRows || boxRows.length === 0) return null;
  let hasAnyShots = false;
  let minutesSec = 0;
  let hasMin = false;
  let pts = 0;
  let insideFgm = 0;
  let insideFga = 0;
  let outsideFgm = 0;
  let outsideFga = 0;
  let ftm = 0;
  let fta = 0;
  let oreb = 0;
  let dreb = 0;
  let reb = 0;
  let ast = 0;
  let stl = 0;
  let blk = 0;
  let tov = 0;
  let pf = 0;

  for (const r of boxRows) {
    if (r.minutesSec !== null && r.minutesSec !== undefined) {
      minutesSec += Number(r.minutesSec);
      hasMin = true;
    }
    pts += Number(r.pts || 0);
    if (r.insideFga !== null && r.insideFga !== undefined) {
      insideFgm += Number(r.insideFgm || 0);
      insideFga += Number(r.insideFga || 0);
      hasAnyShots = true;
    }
    if (r.outsideFga !== null && r.outsideFga !== undefined) {
      outsideFgm += Number(r.outsideFgm || 0);
      outsideFga += Number(r.outsideFga || 0);
      hasAnyShots = true;
    }
    ftm += Number(r.ftm || 0);
    fta += Number(r.fta || 0);
    oreb += Number(r.oreb || 0);
    dreb += Number(r.dreb || 0);
    reb += Number(r.reb ?? Number(r.oreb || 0) + Number(r.dreb || 0));
    ast += Number(r.ast || 0);
    stl += Number(r.stl || 0);
    blk += Number(r.blk || 0);
    tov += Number(r.tov || 0);
    pf += Number(r.pf || 0);
  }

  return {
    minutesSec: hasMin ? minutesSec : defaultMinutesSec,
    pts: teamScore !== null && teamScore !== undefined ? teamScore : pts,
    insideFgm: hasAnyShots ? insideFgm : null,
    insideFga: hasAnyShots ? insideFga : null,
    outsideFgm: hasAnyShots ? outsideFgm : null,
    outsideFga: hasAnyShots ? outsideFga : null,
    ftm,
    fta,
    oreb,
    dreb,
    reb,
    ast,
    stl,
    blk,
    tov,
    pf,
  };
}

function mergeTotals(explicitTotals, derivedTotals) {
  if (!explicitTotals && !derivedTotals) return null;
  if (!explicitTotals) return derivedTotals;
  if (!derivedTotals) return explicitTotals;
  const out = { ...derivedTotals };
  for (const [k, v] of Object.entries(explicitTotals)) {
    if (v !== null && v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function accumulateBoxRow(acc, row, context) {
  const { pointSystem, courtN, teamTotals, oppTotals } = context;

  acc.trackedGames += 1;

  const pts = Number(row.pts || 0);
  acc.pts += pts;

  const hasInside = row.insideFga !== null && row.insideFga !== undefined;
  const hasOutside = row.outsideFga !== null && row.outsideFga !== undefined;
  const hasFt = row.fta !== null && row.fta !== undefined;
  const hasShotBreakdown = hasInside || hasOutside;

  const inM = Number(row.insideFgm || 0);
  const inA = hasInside ? Number(row.insideFga || 0) : 0;
  const outM = Number(row.outsideFgm || 0);
  const outA = hasOutside ? Number(row.outsideFga || 0) : 0;
  const ftM = Number(row.ftm || 0);
  const ftA = hasFt ? Number(row.fta || 0) : 0;

  const fgm = inM + outM;
  const fga = inA + outA;

  if (hasShotBreakdown || hasFt) {
    acc.shotSplitGames += 1;
    acc.insideFgm += inM;
    acc.insideFga += inA;
    acc.outsideFgm += outM;
    acc.outsideFga += outA;
    acc.fgm += fgm;
    acc.fga += fga;
    acc.ftm += ftM;
    acc.fta += ftA;

    // Point-system normalization for TS%
    let eqPts = 0;
    if (pointSystem === '2_3') {
      eqPts = hasShotBreakdown ? 2 * inM + 3 * outM + ftM : pts;
    } else {
      // 1_2 system normalized to 2_3 NBA reference scale strictly for TS%
      eqPts = 2 * inM + 3 * outM + ftM;
    }
    if (fga > 0 || ftA > 0) {
      acc.eqPtsForTs += eqPts;
      acc.fgaForTs += fga;
      acc.ftaForTs += ftA;
    }
  } else if (pointSystem === '2_3' && pts > 0) {
    // No shot breakdown yet 2_3 game: cannot compute TS% without FGA/FTA
  }

  const oreb = Number(row.oreb || 0);
  const dreb = Number(row.dreb || 0);
  const reb =
    row.reb !== null && row.reb !== undefined ? Number(row.reb) : oreb + dreb;
  const ast = Number(row.ast || 0);
  const stl = Number(row.stl || 0);
  const blk = Number(row.blk || 0);
  const blka = Number(row.blka || 0);
  const tov = Number(row.tov || 0);
  const pf = Number(row.pf || 0);
  const fd = Number(row.fd || 0);

  acc.trackedRebGames += 1;
  acc.trackedAstGames += 1;
  acc.trackedDefGames += 1;

  acc.oreb += oreb;
  acc.dreb += dreb;
  acc.reb += reb;
  acc.ast += ast;
  acc.stl += stl;
  acc.blk += blk;
  acc.blka += blka;
  acc.tov += tov;
  acc.pf += pf;
  acc.fd += fd;

  if (row.plusMinus !== null && row.plusMinus !== undefined) {
    acc.plusMinus += Number(row.plusMinus);
    acc.trackedPlusMinusGames += 1;
  }

  // Double-Double (DD2) & Triple-Double (TD3) per game
  const doubleDigitCats = [pts, reb, ast, stl, blk].filter((v) => v >= 10).length;
  if (doubleDigitCats >= 2) acc.dd2 += 1;
  if (doubleDigitCats >= 3) acc.td3 += 1;

  // Hollinger Game Score (GmSc) & NBA Efficiency (EFF)
  // Guard against phantom positive bonus when FGA/FTA aren't tracked (e.g., KOTC sessions)
  const effectiveDreb = row.dreb !== null && row.dreb !== undefined ? dreb : Math.max(0, reb - oreb);
  const shotFgGmSc = hasShotBreakdown ? 0.4 * fgm - 0.7 * fga : 0;
  const missedFg = hasShotBreakdown ? Math.max(0, fga - fgm) : 0;
  const missedFt = hasFt ? Math.max(0, ftA - ftM) : 0;
  const gmSc =
    pts +
    shotFgGmSc -
    0.4 * missedFt +
    0.7 * oreb +
    0.3 * effectiveDreb +
    stl +
    0.7 * ast +
    0.7 * blk -
    0.4 * pf -
    tov;
  const eff = pts + reb + ast + stl + blk - (missedFg + missedFt + tov);

  acc.gmScSum += gmSc;
  acc.gmScGames += 1;
  acc.effSum += eff;
  acc.effGames += 1;

  // Individual Possession Estimate
  if (hasShotBreakdown || hasFt || tov > 0) {
    const estPoss = Math.max(0, fga + 0.44 * ftA - oreb + tov);
    acc.playerPossSum += estPoss;
    acc.hasPlayerPoss = true;
  }

  // Hustle & Misc
  const miscKeys = [
    'ptsFastBreak',
    'ptsOffTurnovers',
    'ptsInPaint',
    'ptsSecondChance',
    'deflections',
    'looseBallsRecovered',
    'chargesDrawn',
    'screenAssists',
    'contestedShots2pt',
    'contestedShots3pt',
    'boxOuts',
  ];
  let hadHustle = false;
  for (const k of miscKeys) {
    if (row[k] !== null && row[k] !== undefined) {
      acc[k] += Number(row[k]);
      hadHustle = true;
    }
  }
  if (hadHustle) acc.hustleGames += 1;

  // Minutes & Team/Opponent Advanced Metrics (Dynamic Court Size N)
  const minSec = row.minutesSec !== null && row.minutesSec !== undefined ? Number(row.minutesSec) : null;
  if (minSec !== null && minSec > 0) {
    acc.minutesSec += minSec;
    acc.timedGames += 1;

    const tmMinSec =
      teamTotals?.minutesSec !== null && teamTotals?.minutesSec !== undefined
        ? Number(teamTotals.minutesSec)
        : null;

    if (tmMinSec && tmMinSec > 0 && courtN > 0) {
      // courtShare = MIN / (Tm_MIN / N)
      const courtShare = minSec / (tmMinSec / courtN);

      // USG%
      const tmFga =
        teamTotals.insideFga !== null && teamTotals.outsideFga !== null
          ? Number(teamTotals.insideFga || 0) + Number(teamTotals.outsideFga || 0)
          : null;
      const tmFgm =
        teamTotals.insideFgm !== null && teamTotals.outsideFgm !== null
          ? Number(teamTotals.insideFgm || 0) + Number(teamTotals.outsideFgm || 0)
          : null;
      const tmFta = Number(teamTotals.fta || 0);
      const tmTov = Number(teamTotals.tov || 0);

      if (tmFga !== null) {
        const tmPlays = tmFga + 0.44 * tmFta + tmTov;
        if (tmPlays > 0) {
          acc.usgPlayerPlays += fga + 0.44 * ftA + tov;
          acc.usgTeamPlaysOnCourt += courtShare * tmPlays;
        }
      }

      // AST%
      if (tmFgm !== null) {
        const teammateFgmOnCourt = courtShare * tmFgm - fgm;
        if (teammateFgmOnCourt > 0) {
          acc.astPlayerAst += ast;
          acc.astTeamTeammateFgmOnCourt += teammateFgmOnCourt;
        }
      }

      // Rebound Percentages & Defense Percentages (require Opponent Totals too)
      if (oppTotals) {
        const tmOreb = teamTotals.oreb;
        const tmDreb = teamTotals.dreb;
        const tmReb = teamTotals.reb;
        const oppOreb = oppTotals.oreb;
        const oppDreb = oppTotals.dreb;
        const oppReb = oppTotals.reb;

        if (tmOreb !== null && oppDreb !== null && tmOreb + oppDreb > 0) {
          acc.orebPlayer += oreb;
          acc.orebAvailableOnCourt += courtShare * (Number(tmOreb) + Number(oppDreb));
        }
        if (tmDreb !== null && oppOreb !== null && tmDreb + oppOreb > 0) {
          acc.drebPlayer += effectiveDreb;
          acc.drebAvailableOnCourt += courtShare * (Number(tmDreb) + Number(oppOreb));
        }
        if (tmReb !== null && oppReb !== null && tmReb + oppReb > 0) {
          acc.trbPlayer += reb;
          acc.trbAvailableOnCourt += courtShare * (Number(tmReb) + Number(oppReb));
        }

        const oppInsideFga = oppTotals.insideFga;
        const oppOutsideFga = oppTotals.outsideFga;
        const oppFga =
          oppInsideFga !== null && oppInsideFga !== undefined
            ? Number(oppInsideFga || 0) + Number(oppOutsideFga || 0)
            : null;
        const oppFta = Number(oppTotals.fta || 0);
        const oppTov = Number(oppTotals.tov || 0);
        const oppOrebNum = Number(oppTotals.oreb || 0);

        if (oppFga !== null) {
          const oppPoss = oppFga + 0.44 * oppFta - oppOrebNum + oppTov;
          if (oppPoss > 0) {
            acc.stlPlayer += stl;
            acc.stlOppPossOnCourt += courtShare * oppPoss;

            if (oppTotals.pts !== null && oppTotals.pts !== undefined) {
              acc.drtgOppPtsOnCourt += courtShare * Number(oppTotals.pts);
              acc.drtgOppPossOnCourt += courtShare * oppPoss;
            }
          }
        }

        if (oppInsideFga !== null && oppInsideFga !== undefined && Number(oppInsideFga) > 0) {
          acc.blkPlayer += blk;
          acc.blkOppInsideFgaOnCourt += courtShare * Number(oppInsideFga);
        }

        if (tmFga !== null) {
          const tmPoss = tmFga + 0.44 * tmFta - Number(teamTotals.oreb || 0) + tmTov;
          if (tmPoss > 0 && teamTotals.pts !== null && teamTotals.pts !== undefined) {
            acc.ortgTeamPtsOnCourt += courtShare * Number(teamTotals.pts);
            acc.ortgTeamPossOnCourt += courtShare * tmPoss;
          }
        }
      }
    }
  }

  // PIE (Player Impact Estimate — works whenever both Team & Opponent full Box Totals exist)
  if (
    teamTotals &&
    oppTotals &&
    teamTotals.insideFga !== null &&
    oppTotals.insideFga !== null &&
    teamTotals.reb !== null &&
    oppTotals.reb !== null
  ) {
    const calcPieFormula = (s) => {
      const sFgm = Number(s.insideFgm || 0) + Number(s.outsideFgm || 0);
      const sFga = Number(s.insideFga || 0) + Number(s.outsideFga || 0);
      const sFtm = Number(s.ftm || 0);
      const sFta = Number(s.fta || 0);
      const sOreb = Number(s.oreb || 0);
      const sDreb =
        s.dreb !== null && s.dreb !== undefined
          ? Number(s.dreb)
          : Math.max(0, Number(s.reb || 0) - sOreb);
      return (
        Number(s.pts || 0) +
        sFgm +
        sFtm -
        sFga -
        sFta +
        sDreb +
        0.5 * sOreb +
        Number(s.ast || 0) +
        Number(s.stl || 0) +
        0.5 * Number(s.blk || 0) -
        Number(s.pf || 0) -
        Number(s.tov || 0)
      );
    };

    const playerPie =
      pts +
      fgm +
      ftM -
      fga -
      ftA +
      effectiveDreb +
      0.5 * oreb +
      ast +
      stl +
      0.5 * blk -
      pf -
      tov;
    const gamePieDen = calcPieFormula(teamTotals) + calcPieFormula(oppTotals);

    if (gamePieDen > 0) {
      acc.piePlayerNum += playerPie;
      acc.pieGameDen += gamePieDen;
    }
  }
}

function finalizeStatsRow(acc, rateMode = 'totals') {
  const gp = acc.gp;
  const winPct = gp > 0 ? roundStat((acc.w / gp) * 100, 1) : null;

  // Percentages & Ratios (ALWAYS from total numerators / total denominators)
  const fgPct = roundStat(safeDiv(acc.fgm, acc.fga, 100), 1);
  const insidePct = roundStat(safeDiv(acc.insideFgm, acc.insideFga, 100), 1);
  const outsidePct = roundStat(safeDiv(acc.outsideFgm, acc.outsideFga, 100), 1);
  const ftPct = roundStat(safeDiv(acc.ftm, acc.fta, 100), 1);
  const efgPct = roundStat(safeDiv(acc.fgm + 0.5 * acc.outsideFgm, acc.fga, 100), 1);
  const tsDen = 2 * (acc.fgaForTs + 0.44 * acc.ftaForTs);
  const tsPct = roundStat(safeDiv(acc.eqPtsForTs, tsDen, 100), 1);
  const threePar = roundStat(safeDiv(acc.outsideFga, acc.fga, 1), 3);
  const ftr = roundStat(safeDiv(acc.fta, acc.fga, 1), 3);

  const astTo =
    acc.tov > 0
      ? roundStat(acc.ast / acc.tov, 2)
      : acc.ast > 0
      ? roundStat(acc.ast, 2)
      : null;
  const stlTo =
    acc.tov > 0
      ? roundStat(acc.stl / acc.tov, 2)
      : acc.stl > 0
      ? roundStat(acc.stl, 2)
      : null;
  const tovDen = acc.fga + 0.44 * acc.fta + acc.tov;
  const tovPct = roundStat(safeDiv(acc.tov, tovDen, 100), 1);

  // Advanced Minute / Team Dependent Metrics
  const usgPct = roundStat(safeDiv(acc.usgPlayerPlays, acc.usgTeamPlaysOnCourt, 100), 1);
  const astPct = roundStat(safeDiv(acc.astPlayerAst, acc.astTeamTeammateFgmOnCourt, 100), 1);
  const orebPct = roundStat(safeDiv(acc.orebPlayer, acc.orebAvailableOnCourt, 100), 1);
  const drebPct = roundStat(safeDiv(acc.drebPlayer, acc.drebAvailableOnCourt, 100), 1);
  const trbPct = roundStat(safeDiv(acc.trbPlayer, acc.trbAvailableOnCourt, 100), 1);
  const stlPct = roundStat(safeDiv(acc.stlPlayer, acc.stlOppPossOnCourt, 100), 1);
  const blkPct = roundStat(safeDiv(acc.blkPlayer, acc.blkOppInsideFgaOnCourt, 100), 1);

  // Estimated ORtg / DRtg / NetRtg (fall back to individual poss estimate for ORtg when team totals unavailable)
  const ortg =
    acc.ortgTeamPossOnCourt > 0
      ? roundStat((acc.ortgTeamPtsOnCourt / acc.ortgTeamPossOnCourt) * 100, 1)
      : acc.playerPossSum > 0
      ? roundStat((acc.pts / acc.playerPossSum) * 100, 1)
      : null;
  const drtg =
    acc.drtgOppPossOnCourt > 0
      ? roundStat((acc.drtgOppPtsOnCourt / acc.drtgOppPossOnCourt) * 100, 1)
      : null;
  const netRtg = ortg !== null && drtg !== null ? roundStat(ortg - drtg, 1) : null;
  const pie = roundStat(safeDiv(acc.piePlayerNum, acc.pieGameDen, 100), 1);

  const minutesTotal = acc.minutesSec > 0 ? roundStat(acc.minutesSec / 60, 1) : null;
  const minutesPg =
    acc.timedGames > 0 && acc.minutesSec > 0
      ? roundStat(acc.minutesSec / 60 / acc.timedGames, 1)
      : null;

  // Rate scaler helper for Counting Stats (Totals | Per Game | Per 36 Min | Per 100 Poss)
  const scaleStat = (totalVal, gameDenom, decimals = 1) => {
    if (rateMode === 'totals') {
      return gameDenom > 0 ? roundStat(totalVal, decimals === 1 ? 0 : decimals) : 0;
    }
    if (rateMode === 'per_36') {
      if (acc.minutesSec <= 0) return null;
      return roundStat((totalVal * (36 * 60)) / acc.minutesSec, 1);
    }
    if (rateMode === 'per_100_poss') {
      const possDen = acc.ortgTeamPossOnCourt > 0 ? acc.ortgTeamPossOnCourt : acc.playerPossSum;
      if (possDen <= 0) return null;
      return roundStat((totalVal * 100) / possDen, 1);
    }
    // Default: 'averages' (Per Tracked Game)
    if (!gameDenom || gameDenom <= 0) return null;
    return roundStat(totalVal / gameDenom, 1);
  };

  const tg = acc.trackedGames;
  const assignedDiff = acc.teamAssignedPF - acc.teamAssignedPA;

  return {
    playerId: acc.playerId,
    isGuest: Boolean(acc.isGuest),
    fullName: acc.fullName,
    nickname: acc.nickname,
    jerseyNumber: acc.jerseyNumber,
    memberTier: acc.memberTier,
    primaryPosition: acc.primaryPosition,
    ovr: acc.ovr,
    isEvaluated: acc.isEvaluated,

    // Participation
    gp,
    trackedGames: tg,
    timedGames: acc.timedGames,
    w: acc.w,
    l: acc.l,
    d: acc.d,
    winPct,
    min: rateMode === 'totals' ? minutesTotal : minutesPg,
    minutesSec: acc.minutesSec,

    // Traditional
    pts: scaleStat(acc.pts, tg),
    ptsTotal: acc.pts,
    ppg: tg > 0 ? roundStat(acc.pts / tg, 1) : null,

    fgm: scaleStat(acc.fgm, acc.shotSplitGames),
    fga: scaleStat(acc.fga, acc.shotSplitGames),
    insideFgm: scaleStat(acc.insideFgm, acc.shotSplitGames),
    insideFga: scaleStat(acc.insideFga, acc.shotSplitGames),
    outsideFgm: scaleStat(acc.outsideFgm, acc.shotSplitGames),
    outsideFga: scaleStat(acc.outsideFga, acc.shotSplitGames),
    ftm: scaleStat(acc.ftm, acc.shotSplitGames),
    fta: scaleStat(acc.fta, acc.shotSplitGames),

    // Raw attempt totals for smart minimum-attempt filtering
    rawFga: acc.fga,
    rawOutsideFga: acc.outsideFga,
    rawFta: acc.fta,

    oreb: scaleStat(acc.oreb, acc.trackedRebGames),
    dreb: scaleStat(acc.dreb, acc.trackedRebGames),
    reb: scaleStat(acc.reb, acc.trackedRebGames),
    ast: scaleStat(acc.ast, acc.trackedAstGames),
    stl: scaleStat(acc.stl, acc.trackedDefGames),
    blk: scaleStat(acc.blk, acc.trackedDefGames),
    blka: scaleStat(acc.blka, acc.trackedDefGames),
    tov: scaleStat(acc.tov, tg),
    pf: scaleStat(acc.pf, tg),
    fd: scaleStat(acc.fd, tg),

    // 2v2_individual separated team-assigned score metrics
    teamAssignedPF:
      rateMode === 'totals'
        ? acc.teamAssignedPF
        : acc.assignedGames > 0
        ? roundStat(acc.teamAssignedPF / acc.assignedGames, 1)
        : null,
    teamAssignedPA:
      rateMode === 'totals'
        ? acc.teamAssignedPA
        : acc.assignedGames > 0
        ? roundStat(acc.teamAssignedPA / acc.assignedGames, 1)
        : null,
    teamAssignedDiff:
      rateMode === 'totals'
        ? assignedDiff
        : acc.assignedGames > 0
        ? roundStat(assignedDiff / acc.assignedGames, 1)
        : null,

    // KOTC specific metrics
    kotcMaxStreak: acc.kotcMaxStreak,
    kotcRebounds:
      rateMode === 'totals'
        ? acc.kotcRebounds
        : acc.kotcSessions > 0
        ? roundStat(acc.kotcRebounds / acc.kotcSessions, 1)
        : null,
    kotcTurnsPlayed:
      rateMode === 'totals'
        ? acc.kotcTurnsPlayed
        : acc.kotcSessions > 0
        ? roundStat(acc.kotcTurnsPlayed / acc.kotcSessions, 1)
        : null,

    // Shooting Splits
    fgPct,
    insidePct,
    outsidePct,
    ftPct,
    efgPct,
    tsPct,
    threePar,
    ftr,

    // Impact & Advanced
    plusMinusTotal: acc.trackedPlusMinusGames > 0 ? acc.plusMinus : null,
    plusMinusPg:
      acc.trackedPlusMinusGames > 0
        ? roundStat(acc.plusMinus / acc.trackedPlusMinusGames, 1)
        : null,
    plusMinus:
      rateMode === 'totals'
        ? acc.trackedPlusMinusGames > 0
          ? acc.plusMinus
          : null
        : acc.trackedPlusMinusGames > 0
        ? roundStat(acc.plusMinus / acc.trackedPlusMinusGames, 1)
        : null,

    gmSc:
      rateMode === 'totals'
        ? acc.gmScGames > 0
          ? roundStat(acc.gmScSum, 1)
          : null
        : acc.gmScGames > 0
        ? roundStat(acc.gmScSum / acc.gmScGames, 1)
        : null,
    eff:
      rateMode === 'totals'
        ? acc.effGames > 0
          ? roundStat(acc.effSum, 1)
          : null
        : acc.effGames > 0
        ? roundStat(acc.effSum / acc.effGames, 1)
        : null,

    astTo,
    stlTo,
    tovPct,
    usgPct,
    astPct,
    orebPct,
    drebPct,
    trbPct,
    stlPct,
    blkPct,
    ortg,
    drtg,
    netRtg,
    pie,
    dd2: acc.dd2,
    td3: acc.td3,

    // Hustle & Misc
    deflections: scaleStat(acc.deflections, acc.hustleGames || tg),
    looseBallsRecovered: scaleStat(acc.looseBallsRecovered, acc.hustleGames || tg),
    chargesDrawn: scaleStat(acc.chargesDrawn, acc.hustleGames || tg),
    screenAssists: scaleStat(acc.screenAssists, acc.hustleGames || tg),
    contestedShots2pt: scaleStat(acc.contestedShots2pt, acc.hustleGames || tg),
    contestedShots3pt: scaleStat(acc.contestedShots3pt, acc.hustleGames || tg),
    boxOuts: scaleStat(acc.boxOuts, acc.hustleGames || tg),
    ptsFastBreak: scaleStat(acc.ptsFastBreak, acc.hustleGames || tg),
    ptsOffTurnovers: scaleStat(acc.ptsOffTurnovers, acc.hustleGames || tg),
    ptsInPaint: scaleStat(acc.ptsInPaint, acc.hustleGames || tg),
    ptsSecondChance: scaleStat(acc.ptsSecondChance, acc.hustleGames || tg),
  };
}

function matchFitsMode(source, format, targetMode) {
  if (!targetMode || targetMode === 'all') return true;
  if (targetMode === 'all_internal') return source === 'internal';
  if (targetMode === 'all_friendlies') return source === 'friendly';
  if (targetMode.startsWith('friendly_')) {
    const f = targetMode.replace('friendly_', '');
    return source === 'friendly' && format === f;
  }
  return source === 'internal' && format === targetMode;
}

/**
 * Core aggregation engine processing internal `matches` & external `friendlyMatches`.
 */
export async function aggregateLeaderboardStats(options = {}) {
  const {
    mode = 'all',
    rateMode = 'averages',
    memberTiers = ['core', 'official', 'unofficial', 'retired'],
    includeGuests = false,
    dateFrom = null,
    dateTo = null,
    minGames = 0,
    minFga = 0,
    onlyPlayerIds = null,
  } = options;

  const playerFilter = {};
  if (onlyPlayerIds && onlyPlayerIds.length > 0) {
    playerFilter._id = { $in: onlyPlayerIds };
  } else if (memberTiers && memberTiers.length > 0) {
    playerFilter.memberTier = { $in: memberTiers };
  }

  const players = await Player.find(playerFilter).lean();
  const accMap = new Map();

  for (const p of players) {
    const pid = String(p._id);
    accMap.set(
      pid,
      createEmptyAccumulator({
        playerId: pid,
        isGuest: false,
        fullName: p.fullName,
        nickname: p.nickname,
        jerseyNumber: p.jerseyNumber,
        memberTier: p.memberTier,
        primaryPosition: p.primaryPosition,
        ovr: p.isEvaluated ? p.ovr : null,
        isEvaluated: p.isEvaluated,
      })
    );
  }

  const dateQuery = {};
  if (dateFrom) dateQuery.$gte = new Date(dateFrom);
  if (dateTo) dateQuery.$lte = new Date(dateTo);

  const matchQuery = { status: 'completed' };
  if (Object.keys(dateQuery).length > 0) matchQuery.playedAt = dateQuery;

  const needInternal =
    mode === 'all' ||
    mode === 'all_internal' ||
    ['1v1', '2v2', '3v3', 'kotc', '2v2_individual'].includes(mode);
  const needFriendlies =
    mode === 'all' || mode === 'all_friendlies' || mode.startsWith('friendly_');

  const [internalMatches, friendlyMatches] = await Promise.all([
    needInternal ? Match.find(matchQuery).lean() : Promise.resolve([]),
    needFriendlies ? FriendlyMatch.find(matchQuery).lean() : Promise.resolve([]),
  ]);

  // 1. Process Internal Matches
  for (const m of internalMatches) {
    if (!matchFitsMode('internal', m.format, mode)) continue;
    const pointSystem = m.scoringConfig?.pointSystem || '1_2';
    const courtN = getCourtSizeN(m.format);

    if (m.format === 'kotc' || m.matchType === 'kotc_session') {
      const standings = m.kotcStandings || [];
      if (standings.length === 0) continue;

      const hasKotcRecordedStats =
        hasRecordedMatchBoxScore(m.boxScore) ||
        standings.some(
          (s) =>
            Number(s.points || 0) > 0 ||
            Number(s.rebounds || 0) > 0 ||
            Number(s.turnoversOrOob || 0) > 0 ||
            Number(s.insideFgm || 0) > 0 ||
            Number(s.outsideFgm || 0) > 0
        );
      // Skip KOTC sessions where no individual stats were recorded (all 0s)
      if (!hasKotcRecordedStats) continue;

      const maxPts = Math.max(...standings.map((s) => Number(s.points || 0)));
      const boxByPlayer = new Map(
        (m.boxScore || [])
          .filter((b) => b.playerId && hasTrackedPlayerRow(b))
          .map((b) => [String(b.playerId), b])
      );

      for (const st of standings) {
        const pid = String(st.playerId);
        const acc = accMap.get(pid);
        if (!acc) continue;

        acc.gp += 1;
        acc.kotcSessions += 1;
        if (maxPts > 0 && Number(st.points) === maxPts) acc.w += 1;
        else acc.l += 1;

        acc.kotcPoints += Number(st.points || 0);
        acc.kotcRebounds += Number(st.rebounds || 0);
        acc.kotcTurnoversOrOob += Number(st.turnoversOrOob || 0);
        acc.kotcTurnsPlayed += Number(st.turnsPlayed || 0);
        if (Number(st.maxStreak || 0) > acc.kotcMaxStreak) {
          acc.kotcMaxStreak = Number(st.maxStreak || 0);
        }

        const explicitBox = boxByPlayer.get(pid);
        if (explicitBox) {
          accumulateBoxRow(acc, explicitBox, {
            pointSystem,
            courtN,
            teamTotals: null,
            oppTotals: null,
          });
        } else {
          // Synthesize KOTC session tracking into scoring/rebound/turnover counts
          const synthRow = {
            pts: Number(st.points || 0),
            insideFgm: st.insideFgm ?? null,
            insideFga: null,
            outsideFgm: st.outsideFgm ?? null,
            outsideFga: null,
            reb: Number(st.rebounds || 0),
            tov: Number(st.turnoversOrOob || 0),
            ast: 0,
            stl: 0,
            blk: 0,
            pf: 0,
          };
          accumulateBoxRow(acc, synthRow, {
            pointSystem,
            courtN,
            teamTotals: null,
            oppTotals: null,
          });
        }
      }
      continue;
    }

    // Standard Internal Modes: 1v1, 2v2, 3v3, 2v2_individual
    // Skip matches without recorded individual player statistics (including GP!)
    if (!hasRecordedMatchBoxScore(m.boxScore)) continue;

    const sideAIds = (m.sideA?.playerIds || []).map(String);
    const sideBIds = (m.sideB?.playerIds || []).map(String);
    const scoreA = Number(m.sideA?.score || 0);
    const scoreB = Number(m.sideB?.score || 0);
    const winner =
      m.winnerSide || (scoreA > scoreB ? 'A' : scoreB > scoreA ? 'B' : 'D');

    const trackedBoxRows = (m.boxScore || []).filter((b) => b.playerId && hasTrackedPlayerRow(b));
    const boxRowsA = trackedBoxRows.filter(
      (b) => b.side === 'A' || sideAIds.includes(String(b.playerId))
    );
    const boxRowsB = trackedBoxRows.filter(
      (b) => b.side === 'B' || sideBIds.includes(String(b.playerId))
    );

    const totalGameSec = m.timerConfig?.isTimed
      ? Number(m.timerConfig.periods || 1) * Number(m.timerConfig.periodDurationSec || 0) * courtN
      : null;

    const totalsA = mergeTotals(
      m.teamBoxTotals,
      buildTeamTotalsFromBoxScores(boxRowsA, scoreA, totalGameSec)
    );
    const totalsB = mergeTotals(
      m.oppBoxTotals,
      buildTeamTotalsFromBoxScores(boxRowsB, scoreB, totalGameSec)
    );

    const boxByPlayer = new Map(
      trackedBoxRows.map((b) => [String(b.playerId), b])
    );

    const processSidePlayer = (pid, side) => {
      const acc = accMap.get(pid);
      if (!acc) return;

      // Only count players whose individual stats were recorded for this match
      const pBox = boxByPlayer.get(pid);
      if (!pBox) return;

      acc.gp += 1;
      if (winner === side) acc.w += 1;
      else if (winner === 'D') acc.d += 1;
      else acc.l += 1;

      if (m.format === '2v2_individual') {
        acc.assignedGames += 1;
        acc.teamAssignedPF += side === 'A' ? scoreA : scoreB;
        acc.teamAssignedPA += side === 'A' ? scoreB : scoreA;
      }

      accumulateBoxRow(acc, pBox, {
        pointSystem,
        courtN,
        teamTotals: side === 'A' ? totalsA : totalsB,
        oppTotals: side === 'A' ? totalsB : totalsA,
      });
    };

    for (const pid of sideAIds) processSidePlayer(pid, 'A');
    for (const pid of sideBIds) processSidePlayer(pid, 'B');
  }

  // 2. Process Friendly Matches (External Opponents)
  for (const fm of friendlyMatches) {
    const modeKey = `friendly_${fm.format}`;
    if (!matchFitsMode('friendly', fm.format, mode)) continue;

    // Skip friendly matches without recorded individual player statistics (including GP!)
    if (!hasRecordedMatchBoxScore(fm.boxScore)) continue;

    const pointSystem =
      fm.scoringConfig?.pointSystem || (fm.format === '5v5' ? '2_3' : '1_2');
    const courtN = getCourtSizeN(modeKey);
    const ourScore = Number(fm.ourTeam?.score || 0);
    const oppScore = Number(fm.opponent?.score || 0);
    const res =
      fm.result || (ourScore > oppScore ? 'W' : ourScore < oppScore ? 'L' : 'D');

    const totalGameSec = fm.timerConfig?.isTimed
      ? Number(fm.timerConfig.periods || 1) *
        Number(fm.timerConfig.periodDurationSec || 0) *
        courtN
      : null;

    const trackedFriendlyRows = (fm.boxScore || []).filter((b) => hasTrackedPlayerRow(b));
    const derivedOurTotals = buildTeamTotalsFromBoxScores(
      trackedFriendlyRows,
      ourScore,
      totalGameSec
    );
    const teamTotals = mergeTotals(fm.teamBoxTotals, derivedOurTotals);
    const oppTotals = fm.oppBoxTotals || fm.opponent?.boxTotals || null;

    const boxByRosterId = new Map();
    const boxByGuestId = new Map();
    for (const b of trackedFriendlyRows) {
      if (b.playerId) boxByRosterId.set(String(b.playerId), b);
      else if (b.guestTempId) boxByGuestId.set(String(b.guestTempId), b);
    }

    const participantIds = new Set(boxByRosterId.keys());

    for (const pid of participantIds) {
      const acc = accMap.get(pid);
      if (!acc) continue;
      const pBox = boxByRosterId.get(pid);
      if (!pBox) continue;

      acc.gp += 1;
      if (res === 'W') acc.w += 1;
      else if (res === 'L') acc.l += 1;
      else acc.d += 1;

      accumulateBoxRow(acc, pBox, {
        pointSystem,
        courtN,
        teamTotals,
        oppTotals,
      });
    }

    if (includeGuests && Array.isArray(fm.ourTeam?.guestPlayers)) {
      for (const guest of fm.ourTeam.guestPlayers) {
        const gBox = boxByGuestId.get(String(guest.tempId));
        if (!gBox) continue;

        const gKey = `guest:${guest.name.trim().toLowerCase()}`;
        if (!accMap.has(gKey)) {
          accMap.set(
            gKey,
            createEmptyAccumulator({
              playerId: gKey,
              isGuest: true,
              fullName: guest.name,
              nickname: guest.name,
              jerseyNumber: guest.jerseyNumber,
              memberTier: 'guest',
              primaryPosition: guest.position || 'SF',
              ovr: null,
              isEvaluated: false,
            })
          );
        }
        const gAcc = accMap.get(gKey);
        gAcc.gp += 1;
        if (res === 'W') gAcc.w += 1;
        else if (res === 'L') gAcc.l += 1;
        else gAcc.d += 1;

        accumulateBoxRow(gAcc, gBox, {
          pointSystem,
          courtN,
          teamTotals,
          oppTotals,
        });
      }
    }
  }

  // Finalize & apply minimum sample thresholds
  const rows = [];
  for (const acc of accMap.values()) {
    if (acc.gp < Number(minGames || 0)) continue;
    if (acc.fga < Number(minFga || 0)) continue;
    rows.push(finalizeStatsRow(acc, rateMode));
  }

  return rows;
}

/**
 * Computes full 10-row Career Stats Matrix (both Totals and Averages) for a single Player Profile.
 */
export async function computePlayerCareerMatrix(playerId) {
  const pid = String(playerId);
  const matrix = {};

  await Promise.all(
    STAT_MODES.map(async (modeKey) => {
      const [totalsArr, averagesArr] = await Promise.all([
        aggregateLeaderboardStats({
          mode: modeKey,
          rateMode: 'totals',
          onlyPlayerIds: [pid],
        }),
        aggregateLeaderboardStats({
          mode: modeKey,
          rateMode: 'averages',
          onlyPlayerIds: [pid],
        }),
      ]);
      matrix[modeKey] = {
        totals: totalsArr[0] || null,
        averages: averagesArr[0] || null,
      };
    })
  );

  return matrix;
}

/**
 * Computes Duo Chemistry (best teammates in 2v2 / 2v2_individual / 3v3)
 * and Head-to-Head (H2H) opponent records for a player.
 */
export async function computePlayerChemistryAndH2H(playerId) {
  const pid = String(playerId);
  const [players, matches] = await Promise.all([
    Player.find({}).lean(),
    Match.find({
      status: 'completed',
      format: { $in: ['1v1', '2v2', '3v3', '2v2_individual'] },
      $or: [{ 'sideA.playerIds': playerId }, { 'sideB.playerIds': playerId }],
    })
      .sort({ playedAt: -1 })
      .lean(),
  ]);

  const playerMap = new Map(players.map((p) => [String(p._id), p]));
  const duoMap = new Map();
  const h2hMap = new Map();

  for (const m of matches) {
    const sideAIds = (m.sideA?.playerIds || []).map(String);
    const sideBIds = (m.sideB?.playerIds || []).map(String);
    const onA = sideAIds.includes(pid);
    const mySideIds = onA ? sideAIds : sideBIds;
    const oppSideIds = onA ? sideBIds : sideAIds;
    const myScore = onA ? Number(m.sideA?.score || 0) : Number(m.sideB?.score || 0);
    const oppScore = onA ? Number(m.sideB?.score || 0) : Number(m.sideA?.score || 0);
    const won = myScore > oppScore;
    const lost = myScore < oppScore;

    // Duo Chemistry (2v2, 2v2_individual, 3v3 teammates)
    if (['2v2', '2v2_individual', '3v3'].includes(m.format)) {
      for (const mateId of mySideIds) {
        if (mateId === pid) continue;
        if (!duoMap.has(mateId)) {
          const mate = playerMap.get(mateId);
          duoMap.set(mateId, {
            partnerId: mateId,
            fullName: mate?.fullName || 'Unknown',
            nickname: mate?.nickname || '',
            jerseyNumber: mate?.jerseyNumber ?? null,
            primaryPosition: mate?.primaryPosition || '',
            ovr: mate?.isEvaluated ? mate.ovr : null,
            gp: 0,
            w: 0,
            l: 0,
            pf: 0,
            pa: 0,
          });
        }
        const d = duoMap.get(mateId);
        d.gp += 1;
        if (won) d.w += 1;
        else if (lost) d.l += 1;
        d.pf += myScore;
        d.pa += oppScore;
      }
    }

    // Head-to-Head vs opponents
    for (const oppId of oppSideIds) {
      if (oppId === pid) continue;
      if (!h2hMap.has(oppId)) {
        const opp = playerMap.get(oppId);
        h2hMap.set(oppId, {
          opponentId: oppId,
          fullName: opp?.fullName || 'Unknown',
          nickname: opp?.nickname || '',
          jerseyNumber: opp?.jerseyNumber ?? null,
          primaryPosition: opp?.primaryPosition || '',
          ovr: opp?.isEvaluated ? opp.ovr : null,
          gp: 0,
          w: 0,
          l: 0,
          oneVOneGp: 0,
          oneVOneW: 0,
          oneVOneL: 0,
          pf: 0,
          pa: 0,
        });
      }
      const h = h2hMap.get(oppId);
      h.gp += 1;
      if (won) h.w += 1;
      else if (lost) h.l += 1;
      if (m.format === '1v1') {
        h.oneVOneGp += 1;
        if (won) h.oneVOneW += 1;
        else if (lost) h.oneVOneL += 1;
      }
      h.pf += myScore;
      h.pa += oppScore;
    }
  }

  const duoChemistry = [...duoMap.values()]
    .map((d) => ({
      ...d,
      winPct: d.gp > 0 ? roundStat((d.w / d.gp) * 100, 1) : 0,
      diff: d.pf - d.pa,
    }))
    .sort((a, b) => b.winPct - a.winPct || b.w - a.w || b.diff - a.diff);

  const headToHead = [...h2hMap.values()]
    .map((h) => ({
      ...h,
      winPct: h.gp > 0 ? roundStat((h.w / h.gp) * 100, 1) : 0,
      diff: h.pf - h.pa,
    }))
    .sort((a, b) => b.gp - a.gp || b.winPct - a.winPct);

  return { duoChemistry, headToHead };
}

/**
 * Direct Head-to-Head match breakdown between two specific players (for /compare).
 */
export async function computeDirectH2H(playerAId, playerBId) {
  const idA = String(playerAId);
  const idB = String(playerBId);

  const matches = await Match.find({
    status: 'completed',
    format: { $in: ['1v1', '2v2', '3v3', '2v2_individual'] },
    $or: [
      { 'sideA.playerIds': playerAId, 'sideB.playerIds': playerBId },
      { 'sideA.playerIds': playerBId, 'sideB.playerIds': playerAId },
    ],
  })
    .sort({ playedAt: -1 })
    .lean();

  let aWins = 0;
  let bWins = 0;
  let draws = 0;
  const byFormat = {};
  const recentMatches = [];

  for (const m of matches) {
    const aOnSideA = (m.sideA?.playerIds || []).map(String).includes(idA);
    const aScore = aOnSideA ? Number(m.sideA?.score || 0) : Number(m.sideB?.score || 0);
    const bScore = aOnSideA ? Number(m.sideB?.score || 0) : Number(m.sideA?.score || 0);

    if (!byFormat[m.format]) {
      byFormat[m.format] = { gp: 0, aWins: 0, bWins: 0, aPts: 0, bPts: 0 };
    }
    byFormat[m.format].gp += 1;
    byFormat[m.format].aPts += aScore;
    byFormat[m.format].bPts += bScore;

    if (aScore > bScore) {
      aWins += 1;
      byFormat[m.format].aWins += 1;
    } else if (bScore > aScore) {
      bWins += 1;
      byFormat[m.format].bWins += 1;
    } else {
      draws += 1;
    }

    if (recentMatches.length < 10) {
      recentMatches.push({
        _id: m._id,
        format: m.format,
        playedAt: m.playedAt,
        aScore,
        bScore,
        sideAName: m.sideA?.name,
        sideBName: m.sideB?.name,
        winner: aScore > bScore ? 'A' : bScore > aScore ? 'B' : 'D',
      });
    }
  }

  return {
    totalMeetings: matches.length,
    aWins,
    bWins,
    draws,
    byFormat,
    recentMatches,
  };
}

/**
 * Computes Tournament Standings dynamically from tournament matches.
 * Enforces `2v2_individual` tie-break strictly: 1. Win% desc -> 2. (PF - PA) desc -> 3. PF desc.
 */
export function computeTournamentStandings(tournament, matches = [], playersMap = new Map()) {
  const completed = matches.filter((m) => m.status === 'completed');

  if (tournament.format === '2v2_individual') {
    const map = new Map();
    for (const pid of tournament.rosterPlayerIds || []) {
      const key = String(pid._id || pid);
      const pObj = typeof pid === 'object' && pid.fullName ? pid : playersMap.get(key);
      map.set(key, {
        id: key,
        name: pObj?.fullName || 'Player',
        nickname: pObj?.nickname || '',
        jerseyNumber: pObj?.jerseyNumber ?? null,
        ovr: pObj?.isEvaluated ? pObj.ovr : null,
        gp: 0,
        w: 0,
        l: 0,
        pf: 0,
        pa: 0,
      });
    }

    for (const m of completed) {
      const sA = Number(m.sideA?.score || 0);
      const sB = Number(m.sideB?.score || 0);
      for (const rawId of m.sideA?.playerIds || []) {
        const id = String(rawId._id || rawId);
        const row = map.get(id);
        if (!row) continue;
        row.gp += 1;
        if (sA > sB) row.w += 1;
        else if (sB > sA) row.l += 1;
        row.pf += sA;
        row.pa += sB;
      }
      for (const rawId of m.sideB?.playerIds || []) {
        const id = String(rawId._id || rawId);
        const row = map.get(id);
        if (!row) continue;
        row.gp += 1;
        if (sB > sA) row.w += 1;
        else if (sA > sB) row.l += 1;
        row.pf += sB;
        row.pa += sA;
      }
    }

    return [...map.values()]
      .map((r) => ({
        ...r,
        winPct: r.gp > 0 ? roundStat((r.w / r.gp) * 100, 1) : 0,
        rawWinRatio: r.gp > 0 ? r.w / r.gp : 0,
        diff: r.pf - r.pa,
      }))
      .sort(
        (a, b) =>
          b.rawWinRatio - a.rawWinRatio ||
          b.diff - a.diff ||
          b.pf - a.pf
      );
  }

  if (tournament.format === 'kotc') {
    const map = new Map();
    for (const pid of tournament.rosterPlayerIds || []) {
      const key = String(pid._id || pid);
      const pObj = typeof pid === 'object' && pid.fullName ? pid : playersMap.get(key);
      map.set(key, {
        id: key,
        name: pObj?.fullName || 'Player',
        nickname: pObj?.nickname || '',
        jerseyNumber: pObj?.jerseyNumber ?? null,
        ovr: pObj?.isEvaluated ? pObj.ovr : null,
        sessions: 0,
        wins: 0,
        points: 0,
        rebounds: 0,
        turnoversOrOob: 0,
        maxStreak: 0,
        turnsPlayed: 0,
      });
    }

    for (const m of matches) {
      if (m.status === 'scheduled') continue;
      const stList = m.kotcStandings || [];
      if (stList.length === 0) continue;
      const maxPts = Math.max(...stList.map((s) => Number(s.points || 0)));
      const isDone = m.status === 'completed';

      for (const st of stList) {
        const id = String(st.playerId?._id || st.playerId);
        if (!map.has(id)) {
          const pObj = playersMap.get(id);
          map.set(id, {
            id,
            name: pObj?.fullName || 'Player',
            nickname: pObj?.nickname || '',
            jerseyNumber: pObj?.jerseyNumber ?? null,
            ovr: pObj?.isEvaluated ? pObj.ovr : null,
            sessions: 0,
            wins: 0,
            points: 0,
            rebounds: 0,
            turnoversOrOob: 0,
            maxStreak: 0,
            turnsPlayed: 0,
          });
        }
        const row = map.get(id);
        row.sessions += 1;
        if (isDone && maxPts > 0 && Number(st.points) === maxPts) row.wins += 1;
        row.points += Number(st.points || 0);
        row.rebounds += Number(st.rebounds || 0);
        row.turnoversOrOob += Number(st.turnoversOrOob || 0);
        row.turnsPlayed += Number(st.turnsPlayed || 0);
        if (Number(st.maxStreak || 0) > row.maxStreak) {
          row.maxStreak = Number(st.maxStreak || 0);
        }
      }
    }

    return [...map.values()].sort(
      (a, b) => b.wins - a.wins || b.points - a.points || b.maxStreak - a.maxStreak
    );
  }

  // Standard Entry-based formats: 1v1, 2v2, 3v3
  const entryMap = new Map();
  for (const entry of tournament.entries || []) {
    const key = String(entry._id);
    const memberOvrs = (entry.playerIds || [])
      .map((pid) => {
        const p = typeof pid === 'object' && pid.fullName ? pid : playersMap.get(String(pid));
        return p?.isEvaluated && typeof p.ovr === 'number' ? p.ovr : null;
      })
      .filter((v) => v !== null);

    const avgOvr =
      memberOvrs.length > 0
        ? Math.round(memberOvrs.reduce((s, v) => s + v, 0) / memberOvrs.length)
        : null;

    entryMap.set(key, {
      id: key,
      name: entry.name,
      playerIds: entry.playerIds,
      avgOvr,
      gp: 0,
      w: 0,
      l: 0,
      pf: 0,
      pa: 0,
    });
  }

  for (const m of completed) {
    const idA = m.sideA?.entryId ? String(m.sideA.entryId) : null;
    const idB = m.sideB?.entryId ? String(m.sideB.entryId) : null;
    const sA = Number(m.sideA?.score || 0);
    const sB = Number(m.sideB?.score || 0);

    if (idA && entryMap.has(idA)) {
      const rA = entryMap.get(idA);
      rA.gp += 1;
      if (sA > sB) rA.w += 1;
      else if (sB > sA) rA.l += 1;
      rA.pf += sA;
      rA.pa += sB;
    }
    if (idB && entryMap.has(idB)) {
      const rB = entryMap.get(idB);
      rB.gp += 1;
      if (sB > sA) rB.w += 1;
      else if (sA > sB) rB.l += 1;
      rB.pf += sB;
      rB.pa += sA;
    }
  }

  return [...entryMap.values()]
    .map((r) => ({
      ...r,
      winPct: r.gp > 0 ? roundStat((r.w / r.gp) * 100, 1) : 0,
      rawWinRatio: r.gp > 0 ? r.w / r.gp : 0,
      diff: r.pf - r.pa,
    }))
    .sort((a, b) => b.rawWinRatio - a.rawWinRatio || b.diff - a.diff || b.pf - a.pf);
}

/**
 * Computes Champion & Podium (2 steps if only 2 teams/players, up to 3 steps if 3+)
 * for any tournament format (`1v1`, `2v2`, `3v3`, `kotc`, `2v2_individual`) and mode.
 */
export function computeTournamentPodium(tournament, matches = [], playersMap = new Map()) {
  const completedMatches = (matches || []).filter((m) => m.status === 'completed');
  if (completedMatches.length === 0) return [];

  const standings = computeTournamentStandings(tournament, matches, playersMap);
  const toIdList = (arr) => (arr || []).map((p) => String(p?._id || p)).filter(Boolean);

  const formatRecord = (row) => {
    if (!row) return '';
    if (tournament.format === 'kotc') {
      const ptsPart = `${row.points ?? 0} PTS`;
      const winPart = row.wins > 0 ? ` • ${row.wins}W` : '';
      return `${ptsPart}${winPart}`;
    }
    const diffStr = row.diff > 0 ? `+${row.diff}` : `${row.diff ?? 0}`;
    return `${row.w ?? 0}W–${row.l ?? 0}L (${diffStr})`;
  };

  // Single Elimination: Rank 1 = Final winner, Rank 2 = Final runner-up, Rank 3 (only if >= 3 entries) = best Semifinal/prior-round loser
  if (tournament.mode === 'single_elim' && !['kotc', '2v2_individual'].includes(tournament.format)) {
    const totalEntries = (tournament.entries || []).length;
    const maxSlots = Math.min(3, totalEntries);
    if (maxSlots < 1) return [];

    const maxRound = Math.max(...matches.map((m) => Number(m.round || 1)));
    const finalMatch = completedMatches.find((m) => Number(m.round || 1) === maxRound);
    if (!finalMatch) return [];

    const sA = Number(finalMatch.sideA?.score || 0);
    const sB = Number(finalMatch.sideB?.score || 0);
    const champSide = sA >= sB ? finalMatch.sideA : finalMatch.sideB;
    const runnerSide = sA >= sB ? finalMatch.sideB : finalMatch.sideA;

    const findStandingRow = (entryId) =>
      entryId ? standings.find((r) => String(r.id) === String(entryId)) : null;

    const podium = [];
    if (champSide?.name && champSide.name !== 'TBD') {
      const st = findStandingRow(champSide.entryId);
      podium.push({
        rank: 1,
        entryId: champSide.entryId || null,
        name: champSide.name,
        playerIds: toIdList(champSide.playerIds),
        recordLabel: formatRecord(st),
      });
    }
    if (maxSlots >= 2 && runnerSide?.name && runnerSide.name !== 'TBD') {
      const st = findStandingRow(runnerSide.entryId);
      podium.push({
        rank: 2,
        entryId: runnerSide.entryId || null,
        name: runnerSide.name,
        playerIds: toIdList(runnerSide.playerIds),
        recordLabel: formatRecord(st),
      });
    }
    if (maxSlots >= 3) {
      const takenIds = new Set(podium.map((p) => (p.entryId ? String(p.entryId) : null)).filter(Boolean));
      const semiMatches = completedMatches.filter((m) => Number(m.round || 1) === maxRound - 1);
      const semiLoserIds = new Set();
      for (const sm of semiMatches) {
        const smA = Number(sm.sideA?.score || 0);
        const smB = Number(sm.sideB?.score || 0);
        const loser = smA >= smB ? sm.sideB : sm.sideA;
        if (loser?.entryId && !takenIds.has(String(loser.entryId))) {
          semiLoserIds.add(String(loser.entryId));
        }
      }

      const thirdCandidate =
        standings.find((r) => semiLoserIds.has(String(r.id))) ||
        standings.find((r) => !takenIds.has(String(r.id)));

      if (thirdCandidate) {
        podium.push({
          rank: 3,
          entryId: thirdCandidate.id,
          name: thirdCandidate.name,
          playerIds: toIdList(thirdCandidate.playerIds),
          recordLabel: formatRecord(thirdCandidate),
        });
      }
    }
    return podium;
  }

  // Standings-based formats: Round Robin (1v1/2v2/3v3), 2v2_individual, KOTC
  const maxSlots = Math.min(3, standings.length);
  if (maxSlots < 1) return [];

  return standings.slice(0, maxSlots).map((row, idx) => {
    const isIndividual = tournament.format === '2v2_individual' || tournament.format === 'kotc';
    return {
      rank: idx + 1,
      entryId: isIndividual ? null : row.id,
      name: isIndividual ? row.nickname || row.name : row.name,
      playerIds: isIndividual ? [String(row.id)] : toIdList(row.playerIds),
      recordLabel: formatRecord(row),
    };
  });
}

/**
 * Synchronizes Tournament completion status & persisted Champion/Podium awards.
 * - For non-KOTC formats: automatically completes & crowns Champion when ALL scheduled matches finish,
 *   or reverts to `ongoing` if a match is reopened.
 * - Also called directly when Admin manually marks a tournament `completed` or `ongoing`.
 */
export async function syncTournamentCompletionAndAwards(tournamentId, options = {}) {
  if (!tournamentId) return null;
  const { forceMode = null } = options; // 'complete' | 'reopen' | null (auto from matches)

  const tournament = await Tournament.findById(tournamentId);
  if (!tournament) return null;

  const [matches, allPlayers] = await Promise.all([
    Match.find({ tournamentId: tournament._id }).sort({ round: 1, matchOrder: 1 }).lean(),
    Player.find({}).lean(),
  ]);
  const playersMap = new Map(allPlayers.map((p) => [String(p._id), p]));

  const isKotc = tournament.format === 'kotc';
  const allMatchesCompleted =
    matches.length > 0 && matches.every((m) => m.status === 'completed');

  let shouldComplete = tournament.status === 'completed';
  if (forceMode === 'complete') {
    shouldComplete = true;
  } else if (forceMode === 'reopen') {
    shouldComplete = false;
  } else if (!isKotc) {
    // Auto-complete as soon as all matches finish; revert to ongoing if a match is reopened
    if (allMatchesCompleted) {
      shouldComplete = true;
    } else if (tournament.status === 'completed' && !allMatchesCompleted) {
      shouldComplete = false;
    }
  }

  if (shouldComplete) {
    const podium = computeTournamentPodium(tournament.toObject(), matches, playersMap);
    const champ = podium.find((p) => p.rank === 1) || null;

    tournament.status = 'completed';
    if (!tournament.endDate) {
      tournament.endDate = new Date();
    }
    tournament.awards = {
      ...(tournament.awards?.toObject ? tournament.awards.toObject() : tournament.awards || {}),
      championEntryId: champ?.entryId || null,
      championName: champ?.name || '',
      championPlayerIds: champ?.playerIds || [],
      podium,
    };
    await tournament.save();
  } else {
    const changed =
      tournament.status === 'completed' ||
      Boolean(tournament.awards?.championName) ||
      (tournament.awards?.podium?.length || 0) > 0;
    if (changed) {
      tournament.status = 'ongoing';
      tournament.endDate = null;
      tournament.awards = {
        ...(tournament.awards?.toObject ? tournament.awards.toObject() : tournament.awards || {}),
        championEntryId: null,
        championName: '',
        championPlayerIds: [],
        podium: [],
      };
      await tournament.save();
    }
  }

  return tournament;
}

/**
 * Computes Home Dashboard Summary (featured tournament/friendly, mode counts, leaderboards, recent games).
 */
export async function computeDashboardSummary() {
  const [
    players,
    ongoingTournament,
    latestTournament,
    latestFriendly,
    recentInternalMatches,
    recentFriendlies,
    tournamentFormatCounts,
    championsCount,
    friendlyCount,
    allTimeTotals,
    twoVTwoAverages,
    allTimeAverages,
  ] = await Promise.all([
    Player.find({}).lean(),
    Tournament.findOne({ status: 'ongoing' }).sort({ updatedAt: -1 }).lean(),
    Tournament.findOne({}).sort({ startDate: -1 }).lean(),
    FriendlyMatch.findOne({}).sort({ playedAt: -1 }).lean(),
    Match.find({ status: { $in: ['live', 'completed'] } })
      .sort({ playedAt: -1 })
      .limit(5)
      .populate('tournamentId', 'name format')
      .lean(),
    FriendlyMatch.find({ status: { $in: ['live', 'completed'] } })
      .sort({ playedAt: -1 })
      .limit(5)
      .lean(),
    Tournament.aggregate([{ $group: { _id: '$format', count: { $sum: 1 } } }]),
    Tournament.countDocuments({ status: 'completed' }),
    FriendlyMatch.countDocuments(),
    aggregateLeaderboardStats({ mode: 'all', rateMode: 'totals' }),
    aggregateLeaderboardStats({ mode: '2v2', rateMode: 'averages' }),
    aggregateLeaderboardStats({ mode: 'all', rateMode: 'averages' }),
  ]);

  const formatCounts = {
    '1v1': 0,
    '2v2': 0,
    '3v3': 0,
    kotc: 0,
    '2v2_individual': 0,
    friendlies: friendlyCount,
    champions: championsCount,
  };
  for (const item of tournamentFormatCounts) {
    if (item._id in formatCounts) formatCounts[item._id] = item.count;
  }

  const pickTop = (list, key, filterFn = () => true) =>
    [...list]
      .filter((r) => r[key] !== null && r[key] !== undefined && filterFn(r))
      .sort((a, b) => b[key] - a[key])
      .slice(0, 3);

  const evaluatedOvrLeaders = [...players]
    .filter((p) => p.isEvaluated && typeof p.ovr === 'number')
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 3)
    .map((p) => ({
      playerId: String(p._id),
      fullName: p.fullName,
      nickname: p.nickname,
      jerseyNumber: p.jerseyNumber,
      primaryPosition: p.primaryPosition,
      ovr: p.ovr,
      isEvaluated: true,
    }));

  return {
    rosterCounts: {
      total: players.length,
      active: players.filter((p) => p.memberTier !== 'retired').length,
      evaluated: players.filter((p) => p.isEvaluated).length,
    },
    featuredTournament: ongoingTournament || latestTournament || null,
    latestFriendly: latestFriendly || null,
    formatCounts,
    leaderboards: {
      allTimePts: pickTop(allTimeTotals, 'pts', (r) => r.pts > 0),
      twoVTwoPpg: pickTop(twoVTwoAverages, 'pts', (r) => r.trackedGames > 0),
      tsPct: pickTop(allTimeAverages, 'tsPct', (r) => r.rawFga >= 1 || r.trackedGames > 0),
      plusMinus: pickTop(allTimeTotals, 'plusMinusTotal', (r) => r.plusMinusTotal !== null),
      ovr: evaluatedOvrLeaders,
    },
    recentInternalMatches,
    recentFriendlies,
  };
}

/**
 * Helper: Computes single-game Hollinger Game Score (GmSc) for a tracked boxScore row.
 */
function computeSingleGameGmSc(row) {
  const pts = Number(row.pts || 0);
  const hasInside = row.insideFga !== null && row.insideFga !== undefined;
  const hasOutside = row.outsideFga !== null && row.outsideFga !== undefined;
  const hasFt = row.fta !== null && row.fta !== undefined;
  const hasShots = hasInside || hasOutside;

  const fgm = Number(row.insideFgm || 0) + Number(row.outsideFgm || 0);
  const fga = (hasInside ? Number(row.insideFga || 0) : 0) + (hasOutside ? Number(row.outsideFga || 0) : 0);
  const ftm = Number(row.ftm || 0);
  const fta = hasFt ? Number(row.fta || 0) : 0;

  const oreb = Number(row.oreb || 0);
  const reb = row.reb !== null && row.reb !== undefined ? Number(row.reb) : oreb + Number(row.dreb || 0);
  const dreb = row.dreb !== null && row.dreb !== undefined ? Number(row.dreb) : Math.max(0, reb - oreb);
  const ast = Number(row.ast || 0);
  const stl = Number(row.stl || 0);
  const blk = Number(row.blk || 0);
  const pf = Number(row.pf || 0);
  const tov = Number(row.tov || 0);

  const shotTerm = hasShots ? 0.4 * fgm - 0.7 * fga : 0;
  const missedFt = hasFt ? Math.max(0, fta - ftm) : 0;

  return roundStat(
    pts + shotTerm - 0.4 * missedFt + 0.7 * oreb + 0.3 * dreb + stl + 0.7 * ast + 0.7 * blk - 0.4 * pf - tov,
    1
  );
}

/**
 * Helper: Formats compact player identity object for records & streak responses.
 */
function pickPlayerRef(p) {
  if (!p) return null;
  return {
    playerId: String(p._id),
    fullName: p.fullName,
    nickname: p.nickname || '',
    jerseyNumber: p.jerseyNumber ?? null,
    primaryPosition: p.primaryPosition || null,
    memberTier: p.memberTier || 'official',
    avatarUrl: p.avatarUrl || '',
    ovr: p.isEvaluated ? p.ovr : null,
    isEvaluated: Boolean(p.isEvaluated),
  };
}

/**
 * Computes Club Records (single-game highs, team/streak milestones, title leaders)
 * AND Hot Streaks / Last-5 Form for every Airumni player.
 *
 * Rules:
 * - Single-game statline records strictly require `hasRecordedMatchBoxScore` & `hasTrackedPlayerRow`
 *   so score-only / all-zero matches NEVER produce fake 0 records.
 * - Match W/L Form & Win Streaks use all completed internal & friendly match outcomes.
 */
export async function computeClubRecordsAndStreaks() {
  const [players, internalMatches, friendlyMatches, completedTournaments] = await Promise.all([
    Player.find({}).lean(),
    Match.find({ status: 'completed' })
      .sort({ playedAt: 1, createdAt: 1 })
      .populate('tournamentId', 'name format')
      .lean(),
    FriendlyMatch.find({ status: 'completed' }).sort({ playedAt: 1, createdAt: 1 }).lean(),
    Tournament.find({ status: 'completed' })
      .populate('awards.championPlayerIds', 'fullName nickname jerseyNumber primaryPosition avatarUrl ovr isEvaluated memberTier')
      .lean(),
  ]);

  const playersMap = new Map(players.map((p) => [String(p._id), p]));

  // Track chronological match outcomes per player for Form & Streaks
  const outcomesByPlayer = new Map();
  // Track career highs + DD2/TD3 per player
  const careerHighsByPlayer = new Map();
  const milestonesByPlayer = new Map();

  for (const p of players) {
    const pid = String(p._id);
    outcomesByPlayer.set(pid, []);
    careerHighsByPlayer.set(pid, {
      pts: null,
      reb: null,
      ast: null,
      outsideFgm: null,
      stl: null,
      blk: null,
      gmSc: null,
      plusMinus: null,
      kotcMaxStreak: null,
    });
    milestonesByPlayer.set(pid, { dd2: 0, td3: 0, firstTd3: null });
  }

  // Single-Game Club Records
  const records = {
    mostPts: null,
    mostReb: null,
    mostAst: null,
    most3pm: null,
    mostStl: null,
    mostBlk: null,
    bestGmSc: null,
    bestPlusMinus: null,
    kotcMaxStreak: null,
  };

  const considerRecord = (key, value, meta, minThreshold = 1) => {
    if (value === null || value === undefined || Number.isNaN(value) || value < minThreshold) return;
    const cur = records[key];
    if (!cur || value > cur.value) {
      records[key] = { value, ...meta };
    }
  };

  const considerCareerHigh = (pid, field, value, meta, minThreshold = 1) => {
    const ch = careerHighsByPlayer.get(pid);
    if (!ch || value === null || value === undefined || Number.isNaN(value) || value < minThreshold) {
      return;
    }
    if (!ch[field] || value > ch[field].value) {
      ch[field] = { value, ...meta };
    }
  };

  // Merge all completed matches chronologically for accurate streaks
  const timeline = [
    ...internalMatches.map((m) => ({
      source: 'internal',
      playedAt: new Date(m.playedAt || m.createdAt || 0).getTime(),
      createdAt: new Date(m.createdAt || 0).getTime(),
      doc: m,
    })),
    ...friendlyMatches.map((fm) => ({
      source: 'friendly',
      playedAt: new Date(fm.playedAt || fm.createdAt || 0).getTime(),
      createdAt: new Date(fm.createdAt || 0).getTime(),
      doc: fm,
    })),
  ].sort((a, b) => a.playedAt - b.playedAt || a.createdAt - b.createdAt);

  let biggestFriendlyWin = null;
  let highestFriendlyTeamScore = null;

  const inspectTrackedBoxRow = (pid, row, matchMeta) => {
    const pObj = playersMap.get(pid);
    if (!pObj) return;
    const pRef = pickPlayerRef(pObj);

    const pts = Number(row.pts || 0);
    const reb =
      row.reb !== null && row.reb !== undefined
        ? Number(row.reb)
        : Number(row.oreb || 0) + Number(row.dreb || 0);
    const ast = Number(row.ast || 0);
    const outsideFgm = Number(row.outsideFgm || 0);
    const stl = Number(row.stl || 0);
    const blk = Number(row.blk || 0);
    const gmSc = computeSingleGameGmSc(row);
    const pm = row.plusMinus !== null && row.plusMinus !== undefined ? Number(row.plusMinus) : null;

    const fullMeta = { player: pRef, ...matchMeta };
    considerRecord('mostPts', pts, fullMeta, 1);
    considerRecord('mostReb', reb, fullMeta, 1);
    considerRecord('mostAst', ast, fullMeta, 1);
    considerRecord('most3pm', outsideFgm, fullMeta, 1);
    considerRecord('mostStl', stl, fullMeta, 1);
    considerRecord('mostBlk', blk, fullMeta, 1);
    considerRecord('bestGmSc', gmSc, fullMeta, 0.1);
    considerRecord('bestPlusMinus', pm, fullMeta, 1);

    considerCareerHigh(pid, 'pts', pts, matchMeta, 1);
    considerCareerHigh(pid, 'reb', reb, matchMeta, 1);
    considerCareerHigh(pid, 'ast', ast, matchMeta, 1);
    considerCareerHigh(pid, 'outsideFgm', outsideFgm, matchMeta, 1);
    considerCareerHigh(pid, 'stl', stl, matchMeta, 1);
    considerCareerHigh(pid, 'blk', blk, matchMeta, 1);
    considerCareerHigh(pid, 'gmSc', gmSc, matchMeta, 0.1);
    considerCareerHigh(pid, 'plusMinus', pm, matchMeta, 1);

    const doubleDigitCats = [pts, reb, ast, stl, blk].filter((v) => v >= 10).length;
    const ms = milestonesByPlayer.get(pid);
    if (ms) {
      if (doubleDigitCats >= 2) ms.dd2 += 1;
      if (doubleDigitCats >= 3) {
        ms.td3 += 1;
        if (!ms.firstTd3) {
          ms.firstTd3 = {
            player: pRef,
            line: `${pts} PTS / ${reb} REB / ${ast} AST`,
            ...matchMeta,
          };
        }
      }
    }
  };

  for (const item of timeline) {
    if (item.source === 'internal') {
      const m = item.doc;
      const matchMetaBase = {
        matchId: String(m._id),
        source: 'internal',
        format: m.format,
        playedAt: m.playedAt || m.createdAt,
        contextLabel: m.tournamentId?.name || m.roundLabel || m.format,
      };

      if (m.format === 'kotc' || m.matchType === 'kotc_session') {
        const stList = m.kotcStandings || [];
        if (stList.length === 0) continue;
        const maxPts = Math.max(...stList.map((s) => Number(s.points || 0)));
        const hasKotcActivity =
          hasRecordedMatchBoxScore(m.boxScore) ||
          stList.some(
            (s) =>
              Number(s.points || 0) > 0 ||
              Number(s.rebounds || 0) > 0 ||
              Number(s.turnoversOrOob || 0) > 0
          );

        const boxByPlayer = new Map(
          (m.boxScore || [])
            .filter((b) => b.playerId && hasTrackedPlayerRow(b))
            .map((b) => [String(b.playerId), b])
        );

        for (const st of stList) {
          const pid = String(st.playerId);
          const pObj = playersMap.get(pid);
          if (!pObj) continue;

          if (maxPts > 0) {
            const res = Number(st.points || 0) === maxPts ? 'W' : 'L';
            outcomesByPlayer.get(pid)?.push({
              result: res,
              format: 'kotc',
              scoreLabel: `${st.points || 0} PTS`,
              matchId: String(m._id),
              source: 'internal',
              label: m.tournamentId?.name || m.roundLabel || 'KOTC',
              playedAt: m.playedAt || m.createdAt,
            });
          }

          if (hasKotcActivity) {
            const meta = { ...matchMetaBase, scoreLabel: `${st.points || 0} PTS` };
            const streakVal = Number(st.maxStreak || 0);
            considerRecord('kotcMaxStreak', streakVal, { player: pickPlayerRef(pObj), ...meta }, 2);
            considerCareerHigh(pid, 'kotcMaxStreak', streakVal, meta, 1);

            const explicitBox = boxByPlayer.get(pid);
            if (explicitBox && hasRecordedMatchBoxScore(m.boxScore)) {
              inspectTrackedBoxRow(pid, explicitBox, meta);
            } else if (Number(st.points || 0) > 0 || Number(st.rebounds || 0) > 0) {
              inspectTrackedBoxRow(
                pid,
                {
                  pts: Number(st.points || 0),
                  insideFgm: st.insideFgm ?? null,
                  insideFga: null,
                  outsideFgm: st.outsideFgm ?? null,
                  outsideFga: null,
                  reb: Number(st.rebounds || 0),
                  tov: Number(st.turnoversOrOob || 0),
                  ast: 0,
                  stl: 0,
                  blk: 0,
                  pf: 0,
                },
                meta
              );
            }
          }
        }
        continue;
      }

      // Standard Internal Matches (1v1, 2v2, 3v3, 2v2_individual)
      const sA = Number(m.sideA?.score || 0);
      const sB = Number(m.sideB?.score || 0);
      const winner = m.winnerSide || (sA > sB ? 'A' : sB > sA ? 'B' : 'D');
      const scoreLabel = `${sA}–${sB}`;
      const label = `${m.sideA?.name || 'Side A'} vs ${m.sideB?.name || 'Side B'}`;

      const recordOutcome = (pid, side) => {
        const list = outcomesByPlayer.get(pid);
        if (!list) return;
        const result = winner === side ? 'W' : winner === 'D' ? 'D' : 'L';
        list.push({
          result,
          format: m.format,
          scoreLabel: side === 'A' ? `${sA}–${sB}` : `${sB}–${sA}`,
          matchId: String(m._id),
          source: 'internal',
          label,
          playedAt: m.playedAt || m.createdAt,
        });
      };

      const seen = new Set();
      for (const rawId of m.sideA?.playerIds || []) {
        const pid = String(rawId);
        if (!seen.has(pid)) {
          seen.add(pid);
          recordOutcome(pid, 'A');
        }
      }
      for (const rawId of m.sideB?.playerIds || []) {
        const pid = String(rawId);
        if (!seen.has(pid)) {
          seen.add(pid);
          recordOutcome(pid, 'B');
        }
      }

      if (hasRecordedMatchBoxScore(m.boxScore)) {
        const matchMeta = { ...matchMetaBase, scoreLabel, contextLabel: label };
        for (const row of m.boxScore || []) {
          if (row.playerId && hasTrackedPlayerRow(row)) {
            inspectTrackedBoxRow(String(row.playerId), row, matchMeta);
          }
        }
      }
    } else {
      // Friendly Match
      const fm = item.doc;
      const our = Number(fm.ourTeam?.score || 0);
      const opp = Number(fm.opponent?.score || 0);
      const res = fm.result || (our > opp ? 'W' : our < opp ? 'L' : 'D');
      const oppName = fm.opponent?.name || 'Opponent';
      const scoreLabel = `${our}–${opp}`;
      const matchMeta = {
        matchId: String(fm._id),
        source: 'friendly',
        format: `friendly_${fm.format}`,
        playedAt: fm.playedAt || fm.createdAt,
        scoreLabel,
        contextLabel: `Airumni vs ${oppName}`,
      };

      if (our > opp) {
        const margin = our - opp;
        if (!biggestFriendlyWin || margin > biggestFriendlyWin.margin) {
          biggestFriendlyWin = {
            margin,
            ourScore: our,
            oppScore: opp,
            opponentName: oppName,
            format: fm.format,
            matchId: String(fm._id),
            playedAt: fm.playedAt || fm.createdAt,
          };
        }
      }
      if (our > 0 && (!highestFriendlyTeamScore || our > highestFriendlyTeamScore.score)) {
        highestFriendlyTeamScore = {
          score: our,
          oppScore: opp,
          opponentName: oppName,
          format: fm.format,
          matchId: String(fm._id),
          playedAt: fm.playedAt || fm.createdAt,
        };
      }

      const participantIds = new Set((fm.ourTeam?.playerIds || []).map(String));
      for (const row of fm.boxScore || []) {
        if (row.playerId) participantIds.add(String(row.playerId));
      }
      for (const pid of participantIds) {
        outcomesByPlayer.get(pid)?.push({
          result: res,
          format: `friendly_${fm.format}`,
          scoreLabel,
          matchId: String(fm._id),
          source: 'friendly',
          label: `vs ${oppName}`,
          playedAt: fm.playedAt || fm.createdAt,
        });
      }

      if (hasRecordedMatchBoxScore(fm.boxScore)) {
        for (const row of fm.boxScore || []) {
          if (row.playerId && hasTrackedPlayerRow(row)) {
            inspectTrackedBoxRow(String(row.playerId), row, matchMeta);
          }
        }
      }
    }
  }

  // Compute Form (last 5), Current Streak, and Longest Win Streak per player
  const playerForms = [];
  let longestWinStreakRecord = null;
  let mostDd2Record = null;
  let firstTd3Record = null;

  for (const p of players) {
    const pid = String(p._id);
    const list = outcomesByPlayer.get(pid) || [];
    const recentForm = list.slice(-5);

    // Current streak (count consecutive matching W or L from end)
    let curType = null;
    let curCount = 0;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const r = list[i].result;
      if (r === 'D') break;
      if (!curType) {
        curType = r;
        curCount = 1;
      } else if (r === curType) {
        curCount += 1;
      } else {
        break;
      }
    }

    // All-time longest win streak
    let maxW = 0;
    let runW = 0;
    for (const o of list) {
      if (o.result === 'W') {
        runW += 1;
        if (runW > maxW) maxW = runW;
      } else {
        runW = 0;
      }
    }

    const pRef = pickPlayerRef(p);
    if (maxW >= 2 && (!longestWinStreakRecord || maxW > longestWinStreakRecord.value)) {
      longestWinStreakRecord = { value: maxW, player: pRef };
    }

    const ms = milestonesByPlayer.get(pid);
    if (ms && ms.dd2 > 0 && (!mostDd2Record || ms.dd2 > mostDd2Record.value)) {
      mostDd2Record = { value: ms.dd2, player: pRef };
    }
    if (ms?.firstTd3) {
      if (
        !firstTd3Record ||
        new Date(ms.firstTd3.playedAt).getTime() < new Date(firstTd3Record.playedAt).getTime()
      ) {
        firstTd3Record = ms.firstTd3;
      }
    }

    const recentWins = recentForm.filter((x) => x.result === 'W').length;
    playerForms.push({
      ...pRef,
      totalMatches: list.length,
      recentForm,
      recentWins,
      currentStreak: { type: curType, count: curCount },
      longestWinStreak: maxW,
      careerHighs: careerHighsByPlayer.get(pid),
    });
  }

  // Count Championship Titles per player
  const titleCountMap = new Map();
  for (const tr of completedTournaments) {
    for (const p of tr.awards?.championPlayerIds || []) {
      const pid = String(p._id || p);
      titleCountMap.set(pid, (titleCountMap.get(pid) || 0) + 1);
    }
  }
  let mostTitlesRecord = null;
  for (const [pid, count] of titleCountMap.entries()) {
    const pObj = playersMap.get(pid);
    if (pObj && count > 0 && (!mostTitlesRecord || count > mostTitlesRecord.value)) {
      mostTitlesRecord = { value: count, player: pickPlayerRef(pObj) };
    }
  }

  // Hot Streaks leaderboard: prioritize active W streaks -> recent wins -> total matches
  const hotStreaks = [...playerForms]
    .filter((f) => f.totalMatches > 0)
    .sort((a, b) => {
      const aHot = a.currentStreak.type === 'W' ? a.currentStreak.count : -a.currentStreak.count;
      const bHot = b.currentStreak.type === 'W' ? b.currentStreak.count : -b.currentStreak.count;
      if (bHot !== aHot) return bHot - aHot;
      if (b.recentWins !== a.recentWins) return b.recentWins - a.recentWins;
      return b.totalMatches - a.totalMatches;
    });

  return {
    singleGameRecords: records,
    clubMilestones: {
      longestWinStreak: longestWinStreakRecord,
      biggestFriendlyWin,
      highestFriendlyTeamScore,
      mostTitles: mostTitlesRecord,
      mostDoubleDoubles: mostDd2Record,
      firstTripleDouble: firstTd3Record,
    },
    hotStreaks,
    playerFormById: Object.fromEntries(playerForms.map((f) => [f.playerId, f])),
  };
}
