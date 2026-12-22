/**
 * Airumni KOTC State Machine & Tournament Auto-Schedule Generator
 *
 * Implements:
 * 1. KOTC `1v2_cutthroat` (default onScoreAction: 'rotate_next') & `1v1_queue` (default: 'stay_on_offense')
 *    with atomic `snapshotBefore` history for multi-step Undo.
 * 2. `2v2_individual` 4-player rotating pairs schedule: (A,B) vs (C,D), (A,C) vs (B,D), (A,D) vs (B,C).
 * 3. Round-Robin (circle algorithm) & Single-Elimination bracket generator.
 */

function createBadRequestError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

export function initializeKotcSession(playerIds = [], variant = '1v2_cutthroat', customOnScoreAction = null) {
  const cleanIds = [...new Set((playerIds || []).map((id) => String(id)).filter(Boolean))];
  const minPlayers = variant === '1v1_queue' ? 2 : 3;
  if (cleanIds.length < minPlayers) {
    throw createBadRequestError(
      variant === '1v1_queue'
        ? 'KOTC 1v1 Queue requires at least 2 distinct players.'
        : 'KOTC 1v2 Cutthroat requires at least 3 distinct players.'
    );
  }
  const onScoreAction =
    customOnScoreAction || (variant === '1v1_queue' ? 'stay_on_offense' : 'rotate_next');

  const defenderCount = variant === '1v1_queue' ? 1 : Math.min(2, Math.max(0, cleanIds.length - 1));
  const offensePlayerId = cleanIds[0] || null;
  const defenderPlayerIds = cleanIds.slice(1, 1 + defenderCount);
  const queuePlayerIds = cleanIds.slice(1 + defenderCount);

  const kotcStandings = cleanIds.map((id, index) => ({
    playerId: id,
    points: 0,
    insideFgm: 0,
    outsideFgm: 0,
    rebounds: 0,
    turnoversOrOob: 0,
    maxStreak: 0,
    currentStreak: 0,
    turnsPlayed: index === 0 ? 1 : 0,
  }));

  return {
    kotcConfig: {
      variant,
      onScoreAction,
      winCondition: 'target_score',
    },
    kotcState: {
      offensePlayerId,
      defenderPlayerIds,
      queuePlayerIds,
    },
    kotcStandings,
    kotcEventLog: [],
  };
}

function clonePlain(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function getDefenderSlots(variant, totalPlayers) {
  if (variant === '1v1_queue') return Math.min(1, Math.max(0, totalPlayers - 1));
  return Math.min(2, Math.max(0, totalPlayers - 1));
}

/**
 * Rotates `[offense, ...defenders, ...queue]` forward by 1 step in FIFO order:
 * - For 3 players in `1v2_cutthroat` `[P1(off), P2(def1), P3(def2)]` -> `[P2(off), P3(def1), P1(def2)]`
 *   (offense drops to defense, next defender steps up to offense).
 * - For 4+ players `[P1(off), P2(def1), P3(def2), P4(q1), ...]` -> `[P2(off), P3(def1), P4(def2), ..., P1]`
 *   (offense goes to back of queue, NEXT UP enters court, next player steps up to offense).
 */
function rotateCyclicNext(kotcState, variant) {
  const offense = kotcState.offensePlayerId ? String(kotcState.offensePlayerId) : null;
  const defenders = (kotcState.defenderPlayerIds || []).map(String);
  const queue = (kotcState.queuePlayerIds || []).map(String);
  if (!offense) return kotcState;

  const all = [offense, ...defenders, ...queue];
  if (all.length <= 1) return kotcState;

  const shifted = [...all.slice(1), all[0]];
  const defCount = getDefenderSlots(variant, shifted.length);

  return {
    offensePlayerId: shifted[0],
    defenderPlayerIds: shifted.slice(1, 1 + defCount),
    queuePlayerIds: shifted.slice(1 + defCount),
  };
}

/**
 * Applies a KOTC live event ('score' | 'rebound' | 'oob_stop' | 'undo') to a Match document.
 */
export function applyKotcEvent(matchDoc, payload) {
  const { type, shotKind = 'inside', actorPlayerId = null } = payload;

  if (type === 'undo') {
    const log = Array.isArray(matchDoc.kotcEventLog) ? [...matchDoc.kotcEventLog] : [];
    if (log.length === 0) {
      return { undone: false, message: 'No KOTC events to undo' };
    }
    const lastEvent = log.pop();
    const snap = lastEvent.snapshotBefore;
    matchDoc.kotcState = snap.kotcState;
    matchDoc.kotcStandings = snap.kotcStandings;
    if (snap.status) {
      matchDoc.status = snap.status;
    }
    matchDoc.kotcEventLog = log;
    return { undone: true, restoredSeq: lastEvent.seq };
  }

  const snapshotBefore = clonePlain({
    kotcState: matchDoc.kotcState,
    kotcStandings: matchDoc.kotcStandings,
    status: matchDoc.status,
  });

  const variant = matchDoc.kotcConfig?.variant || '1v2_cutthroat';
  const onScoreAction =
    matchDoc.kotcConfig?.onScoreAction ||
    (variant === '1v1_queue' ? 'stay_on_offense' : 'rotate_next');
  const pointSystem = matchDoc.scoringConfig?.pointSystem || '1_2';

  const standings = clonePlain(matchDoc.kotcStandings || []);
  const findStanding = (id) => standings.find((s) => String(s.playerId) === String(id));

  let state = clonePlain({
    offensePlayerId: matchDoc.kotcState?.offensePlayerId
      ? String(matchDoc.kotcState.offensePlayerId)
      : null,
    defenderPlayerIds: (matchDoc.kotcState?.defenderPlayerIds || []).map(String),
    queuePlayerIds: (matchDoc.kotcState?.queuePlayerIds || []).map(String),
  });

  const currentOffenseId = state.offensePlayerId;
  let pointsAdded = 0;
  let effectiveActor = actorPlayerId ? String(actorPlayerId) : currentOffenseId;

  if (type === 'score') {
    if (!currentOffenseId) {
      throw new Error('No active offense player set in KOTC state.');
    }
    effectiveActor = currentOffenseId;
    const isOutside = shotKind === 'outside';
    pointsAdded =
      pointSystem === '2_3' ? (isOutside ? 3 : 2) : isOutside ? 2 : 1;

    const scorerRow = findStanding(currentOffenseId);
    if (scorerRow) {
      scorerRow.points += pointsAdded;
      if (isOutside) scorerRow.outsideFgm = (scorerRow.outsideFgm || 0) + 1;
      else scorerRow.insideFgm = (scorerRow.insideFgm || 0) + 1;
      scorerRow.currentStreak = (scorerRow.currentStreak || 0) + 1;
      if (scorerRow.currentStreak > (scorerRow.maxStreak || 0)) {
        scorerRow.maxStreak = scorerRow.currentStreak;
      }
    }

    // Reset streaks for current defenders
    for (const defId of state.defenderPlayerIds) {
      const defRow = findStanding(defId);
      if (defRow) defRow.currentStreak = 0;
    }

    if (onScoreAction === 'rotate_next') {
      state = rotateCyclicNext(state, variant);
      const nextOffRow = findStanding(state.offensePlayerId);
      if (nextOffRow && String(state.offensePlayerId) !== String(currentOffenseId)) {
        nextOffRow.turnsPlayed = (nextOffRow.turnsPlayed || 0) + 1;
      }
    } else {
      // stay_on_offense (default for 1v1_queue): scorer stays, lead defender rotates to back of queue
      if (state.queuePlayerIds.length > 0 && state.defenderPlayerIds.length > 0) {
        const outgoingDef = state.defenderPlayerIds[0];
        const incomingDef = state.queuePlayerIds[0];
        state.defenderPlayerIds = [...state.defenderPlayerIds.slice(1), incomingDef];
        state.queuePlayerIds = [...state.queuePlayerIds.slice(1), outgoingDef];
      }
    }
  } else if (type === 'rebound') {
    const rebounderId = effectiveActor;
    if (!rebounderId) {
      throw new Error('actorPlayerId is required for rebound event.');
    }
    const rebRow = findStanding(rebounderId);
    if (rebRow) {
      rebRow.rebounds = (rebRow.rebounds || 0) + 1;
    }

    // Rebounder immediately becomes offense
    if (String(rebounderId) !== String(currentOffenseId)) {
      const prevOffRow = findStanding(currentOffenseId);
      if (prevOffRow) prevOffRow.currentStreak = 0;
      if (rebRow) rebRow.turnsPlayed = (rebRow.turnsPlayed || 0) + 1;

      const totalPlayers =
        (currentOffenseId ? 1 : 0) +
        state.defenderPlayerIds.length +
        state.queuePlayerIds.length;
      const defSlots = getDefenderSlots(variant, totalPlayers);

      const remainingDefenders = state.defenderPlayerIds.filter((id) => id !== rebounderId);
      const remainingQueue = state.queuePlayerIds.filter((id) => id !== rebounderId);

      if (remainingQueue.length === 0) {
        // 3-player court (no waiting queue): previous offense drops onto defense
        const nextDefs = [...remainingDefenders];
        if (currentOffenseId && !nextDefs.includes(currentOffenseId)) {
          nextDefs.push(currentOffenseId);
        }
        state = {
          offensePlayerId: rebounderId,
          defenderPlayerIds: nextDefs.slice(0, defSlots),
          queuePlayerIds: nextDefs.slice(defSlots),
        };
      } else {
        // 4+ players: previous offense goes to back of queue; NEXT UP fills open defender slot
        const queuePool = [...remainingQueue];
        if (currentOffenseId) queuePool.push(currentOffenseId);

        const nextDefs = [...remainingDefenders];
        while (nextDefs.length < defSlots && queuePool.length > 0) {
          nextDefs.push(queuePool.shift());
        }
        state = {
          offensePlayerId: rebounderId,
          defenderPlayerIds: nextDefs,
          queuePlayerIds: queuePool,
        };
      }
    }
  } else if (type === 'oob_stop') {
    if (currentOffenseId) {
      const offRow = findStanding(currentOffenseId);
      if (offRow) {
        offRow.turnoversOrOob = (offRow.turnoversOrOob || 0) + 1;
        offRow.currentStreak = 0;
      }
    }
    state = rotateCyclicNext(state, variant);
    const nextOffRow = findStanding(state.offensePlayerId);
    if (nextOffRow && String(state.offensePlayerId) !== String(currentOffenseId)) {
      nextOffRow.turnsPlayed = (nextOffRow.turnsPlayed || 0) + 1;
    }
  } else {
    throw new Error(`Unsupported KOTC event type: ${type}`);
  }

  const nextSeq = (matchDoc.kotcEventLog?.length || 0) + 1;
  matchDoc.kotcState = state;
  matchDoc.kotcStandings = standings;
  matchDoc.kotcEventLog = [
    ...(matchDoc.kotcEventLog || []),
    {
      seq: nextSeq,
      timestamp: new Date(),
      type,
      actorPlayerId: effectiveActor,
      pointsAdded,
      shotKind: type === 'score' ? shotKind : null,
      snapshotBefore,
    },
  ];

  // Auto-check target_score winCondition if configured
  const targetScore = matchDoc.scoringConfig?.targetScore;
  const winByTwo = matchDoc.scoringConfig?.winByTwo;
  let targetReachedBy = null;
  if (
    type === 'score' &&
    matchDoc.kotcConfig?.winCondition === 'target_score' &&
    targetScore &&
    targetScore > 0
  ) {
    const sorted = [...standings].sort((a, b) => b.points - a.points);
    const leader = sorted[0];
    const runnerUp = sorted[1];
    if (leader && leader.points >= targetScore) {
      const marginOk = !winByTwo || !runnerUp || leader.points - runnerUp.points >= 2;
      if (marginOk) {
        targetReachedBy = leader.playerId;
      }
    }
  }

  return {
    seq: nextSeq,
    targetReachedBy,
    kotcState: matchDoc.kotcState,
    kotcStandings: matchDoc.kotcStandings,
  };
}

/**
 * Generates exact 3 rotating-pair matches for 4 players (A, B, C, D) in `2v2_individual`:
 * 1. (A, B) vs (C, D)
 * 2. (A, C) vs (B, D)
 * 3. (A, D) vs (B, C)
 */
export function generate2v2IndividualMatches(tournament, playersMap = new Map()) {
  const ids = [...new Set((tournament.rosterPlayerIds || []).map((id) => String(id)).filter(Boolean))];
  if (ids.length !== 4) {
    throw createBadRequestError('2v2_individual auto-schedule requires exactly 4 distinct players.');
  }
  const [A, B, C, D] = ids;
  const labelOf = (p1, p2) => {
    const n1 = playersMap.get(p1)?.nickname || playersMap.get(p1)?.fullName || 'P1';
    const n2 = playersMap.get(p2)?.nickname || playersMap.get(p2)?.fullName || 'P2';
    return `${n1} & ${n2}`;
  };

  const pairings = [
    { round: 1, a: [A, B], b: [C, D] },
    { round: 2, a: [A, C], b: [B, D] },
    { round: 3, a: [A, D], b: [B, C] },
  ];

  return pairings.map((p, idx) => ({
    tournamentId: tournament._id,
    format: '2v2_individual',
    matchType: 'standard',
    round: p.round,
    roundLabel: `Game ${idx + 1}`,
    matchOrder: idx + 1,
    status: 'scheduled',
    scoringConfig: tournament.scoringConfig,
    timerConfig: tournament.timerConfig,
    sideA: {
      entryId: null,
      name: labelOf(p.a[0], p.a[1]),
      playerIds: p.a,
      score: 0,
    },
    sideB: {
      entryId: null,
      name: labelOf(p.b[0], p.b[1]),
      playerIds: p.b,
      score: 0,
    },
  }));
}

/**
 * Round-Robin schedule generator using the standard circle algorithm.
 */
export function generateRoundRobinMatches(tournament) {
  const entries = [...(tournament.entries || [])];
  if (entries.length < 2) {
    throw createBadRequestError('At least 2 entries are required to generate a Round Robin schedule.');
  }

  const list = [...entries];
  if (list.length % 2 === 1) {
    list.push(null); // Bye slot
  }

  const numRounds = list.length - 1;
  const half = list.length / 2;
  const matches = [];
  let order = 1;

  const rotating = [...list];
  for (let round = 1; round <= numRounds; round += 1) {
    for (let i = 0; i < half; i += 1) {
      const eA = rotating[i];
      const eB = rotating[rotating.length - 1 - i];
      if (eA && eB) {
        matches.push({
          tournamentId: tournament._id,
          format: tournament.format,
          matchType: 'standard',
          round,
          roundLabel: `Round ${round}`,
          matchOrder: order++,
          status: 'scheduled',
          scoringConfig: tournament.scoringConfig,
          timerConfig: tournament.timerConfig,
          sideA: {
            entryId: eA._id,
            name: eA.name,
            playerIds: eA.playerIds,
            score: 0,
          },
          sideB: {
            entryId: eB._id,
            name: eB.name,
            playerIds: eB.playerIds,
            score: 0,
          },
        });
      }
    }
    // Keep index 0 fixed, rotate remaining elements clockwise
    const last = rotating.pop();
    rotating.splice(1, 0, last);
  }

  return matches;
}

/**
 * Single Elimination bracket match generator (creates all rounds up to Final).
 */
export function generateSingleElimMatches(tournament) {
  const entries = [...(tournament.entries || [])];
  if (entries.length < 2) {
    throw createBadRequestError('At least 2 entries are required to generate a Single Elimination bracket.');
  }

  let bracketSize = 2;
  while (bracketSize < entries.length) bracketSize *= 2;

  const totalRounds = Math.log2(bracketSize);
  const padded = [...entries];
  while (padded.length < bracketSize) padded.push(null);

  const getRoundName = (r, maxR) => {
    if (r === maxR) return 'Final';
    if (r === maxR - 1) return 'Semifinal';
    if (r === maxR - 2) return 'Quarterfinal';
    return `Round ${r}`;
  };

  const matches = [];
  let order = 1;
  const round1Winners = [];

  // Round 1
  for (let i = 0; i < bracketSize / 2; i += 1) {
    const eA = padded[i];
    const eB = padded[bracketSize - 1 - i];

    if (eA && eB) {
      matches.push({
        tournamentId: tournament._id,
        format: tournament.format,
        matchType: 'standard',
        round: 1,
        roundLabel: getRoundName(1, totalRounds),
        matchOrder: order++,
        bracketSlot: i,
        status: 'scheduled',
        scoringConfig: tournament.scoringConfig,
        timerConfig: tournament.timerConfig,
        sideA: { entryId: eA._id, name: eA.name, playerIds: eA.playerIds, score: 0 },
        sideB: { entryId: eB._id, name: eB.name, playerIds: eB.playerIds, score: 0 },
      });
      round1Winners.push(null);
    } else if (eA || eB) {
      // Automatic bye advancement into Round 2
      round1Winners.push(eA || eB);
    } else {
      round1Winners.push(null);
    }
  }

  // Subsequent rounds (placeholders pre-populated with any Round 1 bye winners)
  let prevAdvancers = round1Winners;
  for (let r = 2; r <= totalRounds; r += 1) {
    const matchesInRound = bracketSize / Math.pow(2, r);
    const nextAdvancers = [];
    for (let m = 0; m < matchesInRound; m += 1) {
      const advA = r === 2 ? prevAdvancers[m * 2] : null;
      const advB = r === 2 ? prevAdvancers[m * 2 + 1] : null;
      matches.push({
        tournamentId: tournament._id,
        format: tournament.format,
        matchType: 'standard',
        round: r,
        roundLabel: getRoundName(r, totalRounds),
        matchOrder: order++,
        bracketSlot: m,
        status: 'scheduled',
        scoringConfig: tournament.scoringConfig,
        timerConfig: tournament.timerConfig,
        sideA: advA
          ? { entryId: advA._id, name: advA.name, playerIds: advA.playerIds, score: 0 }
          : { entryId: null, name: 'TBD', playerIds: [], score: 0 },
        sideB: advB
          ? { entryId: advB._id, name: advB.name, playerIds: advB.playerIds, score: 0 }
          : { entryId: null, name: 'TBD', playerIds: [], score: 0 },
      });
      nextAdvancers.push(null);
    }
    prevAdvancers = nextAdvancers;
  }

  return matches;
}
