/**
 * Airumni Shared NBA 2K OVR & 6-Axis Radar Calculation Engine
 *
 * Pure calculation utilities are shared 1:1 with client/src/utils/ovrEngine.js
 * so Admin attribute sliders preview exact real-time OVR before saving.
 *
 * Rating Scale Note:
 * Raw attributes use 0–100. If Admin wishes to enforce NBA 2K's traditional
 * 25–99 display ceiling/floor on computed OVR, set OVR_DISPLAY_CLAMP.enabled = true.
 */

export const OVR_DISPLAY_CLAMP = {
  enabled: false, // Set to true to clamp displayed/calculated OVR strictly to 25–99 (NBA 2K standard)
  min: 25,
  max: 99,
};

export const ATTRIBUTE_GROUPS = {
  insideScoring: [
    'closeShot',
    'drivingLayup',
    'standingDunk',
    'drivingDunk',
    'postHook',
    'postFade',
    'postControl',
    'drawFoul',
  ],
  outsideScoring: ['midRangeShot', 'threePointShot', 'freeThrow'],
  playmaking: ['passAccuracy', 'ballHandle', 'speedWithBall', 'passIQ', 'passVision'],
  defense: [
    'interiorDefense',
    'perimeterDefense',
    'steal',
    'block',
    'helpDefenseIQ',
    'passPerception',
    'defensiveConsistency',
  ],
  rebounding: ['offensiveRebound', 'defensiveRebound'],
  // Note: Older NBA 2K editions included separate `acceleration` and `lateralQuickness`
  // attributes here. Modern NBA 2K consolidates those into `speed`, `agility`, and
  // `perimeterDefense`. They can be appended here as optional fields if needed later.
  athleticism: [
    'speed',
    'agility',
    'strength',
    'vertical',
    'stamina',
    'hustle',
    'overallDurability',
  ],
  intangiblesMental: ['shotIQ', 'offensiveConsistency', 'hands', 'intangibles', 'potential'],
};

export const ALL_37_ATTRIBUTES = Object.entries(ATTRIBUTE_GROUPS).flatMap(([group, keys]) =>
  keys.map((key) => ({ group, key }))
);

/**
 * Position-specific attribute importance weights (PG, SG, SF, PF, C).
 * Ensures guards aren't penalized for low postHook/standingDunk and bigs aren't
 * penalized for low speedWithBall/ballHandle.
 */
export const POSITION_WEIGHTS = {
  PG: {
    // Inside (8)
    closeShot: 1.5,
    drivingLayup: 2.4,
    standingDunk: 0.1,
    drivingDunk: 0.9,
    postHook: 0.1,
    postFade: 0.3,
    postControl: 0.3,
    drawFoul: 1.6,
    // Outside (3)
    midRangeShot: 2.0,
    threePointShot: 2.6,
    freeThrow: 1.5,
    // Playmaking (5)
    passAccuracy: 2.8,
    ballHandle: 3.0,
    speedWithBall: 2.8,
    passIQ: 2.6,
    passVision: 2.6,
    // Defense (7)
    interiorDefense: 0.3,
    perimeterDefense: 2.2,
    steal: 1.9,
    block: 0.2,
    helpDefenseIQ: 1.4,
    passPerception: 1.8,
    defensiveConsistency: 1.6,
    // Rebounding (2)
    offensiveRebound: 0.3,
    defensiveRebound: 0.9,
    // Athleticism (7)
    speed: 2.5,
    agility: 2.5,
    strength: 0.7,
    vertical: 1.2,
    stamina: 2.0,
    hustle: 1.6,
    overallDurability: 1.2,
    // Intangibles & Mental (5)
    shotIQ: 2.0,
    offensiveConsistency: 2.2,
    hands: 1.6,
    intangibles: 2.2,
    potential: 1.0,
  },
  SG: {
    closeShot: 1.7,
    drivingLayup: 2.5,
    standingDunk: 0.2,
    drivingDunk: 1.7,
    postHook: 0.2,
    postFade: 0.8,
    postControl: 0.5,
    drawFoul: 1.8,
    midRangeShot: 2.4,
    threePointShot: 2.8,
    freeThrow: 1.7,
    passAccuracy: 1.8,
    ballHandle: 2.3,
    speedWithBall: 2.3,
    passIQ: 1.7,
    passVision: 1.5,
    interiorDefense: 0.5,
    perimeterDefense: 2.3,
    steal: 1.8,
    block: 0.5,
    helpDefenseIQ: 1.5,
    passPerception: 1.7,
    defensiveConsistency: 1.7,
    offensiveRebound: 0.5,
    defensiveRebound: 1.1,
    speed: 2.4,
    agility: 2.4,
    strength: 1.0,
    vertical: 1.8,
    stamina: 2.0,
    hustle: 1.6,
    overallDurability: 1.2,
    shotIQ: 2.2,
    offensiveConsistency: 2.4,
    hands: 1.7,
    intangibles: 2.2,
    potential: 1.0,
  },
  SF: {
    closeShot: 1.9,
    drivingLayup: 2.2,
    standingDunk: 0.8,
    drivingDunk: 2.0,
    postHook: 0.6,
    postFade: 1.2,
    postControl: 1.1,
    drawFoul: 1.8,
    midRangeShot: 2.1,
    threePointShot: 2.2,
    freeThrow: 1.5,
    passAccuracy: 1.6,
    ballHandle: 1.8,
    speedWithBall: 1.8,
    passIQ: 1.6,
    passVision: 1.4,
    interiorDefense: 1.4,
    perimeterDefense: 2.3,
    steal: 1.7,
    block: 1.1,
    helpDefenseIQ: 1.8,
    passPerception: 1.7,
    defensiveConsistency: 1.8,
    offensiveRebound: 1.1,
    defensiveRebound: 1.8,
    speed: 2.0,
    agility: 2.0,
    strength: 1.7,
    vertical: 1.9,
    stamina: 1.9,
    hustle: 1.8,
    overallDurability: 1.3,
    shotIQ: 2.0,
    offensiveConsistency: 2.1,
    hands: 1.8,
    intangibles: 2.2,
    potential: 1.0,
  },
  PF: {
    closeShot: 2.3,
    drivingLayup: 1.6,
    standingDunk: 1.9,
    drivingDunk: 1.8,
    postHook: 1.7,
    postFade: 1.7,
    postControl: 1.9,
    drawFoul: 1.7,
    midRangeShot: 1.7,
    threePointShot: 1.6,
    freeThrow: 1.3,
    passAccuracy: 1.3,
    ballHandle: 1.0,
    speedWithBall: 1.0,
    passIQ: 1.3,
    passVision: 1.1,
    interiorDefense: 2.4,
    perimeterDefense: 1.5,
    steal: 1.1,
    block: 2.1,
    helpDefenseIQ: 2.2,
    passPerception: 1.4,
    defensiveConsistency: 1.9,
    offensiveRebound: 2.3,
    defensiveRebound: 2.6,
    speed: 1.4,
    agility: 1.4,
    strength: 2.4,
    vertical: 1.9,
    stamina: 1.7,
    hustle: 1.9,
    overallDurability: 1.4,
    shotIQ: 1.8,
    offensiveConsistency: 1.9,
    hands: 2.0,
    intangibles: 2.2,
    potential: 1.0,
  },
  C: {
    closeShot: 2.6,
    drivingLayup: 1.1,
    standingDunk: 2.5,
    drivingDunk: 1.3,
    postHook: 2.3,
    postFade: 1.6,
    postControl: 2.4,
    drawFoul: 1.8,
    midRangeShot: 1.2,
    threePointShot: 0.9,
    freeThrow: 1.1,
    passAccuracy: 1.2,
    ballHandle: 0.4,
    speedWithBall: 0.4,
    passIQ: 1.2,
    passVision: 1.0,
    interiorDefense: 2.9,
    perimeterDefense: 0.8,
    steal: 0.7,
    block: 2.8,
    helpDefenseIQ: 2.4,
    passPerception: 1.2,
    defensiveConsistency: 2.0,
    offensiveRebound: 2.8,
    defensiveRebound: 3.0,
    speed: 0.9,
    agility: 0.9,
    strength: 2.8,
    vertical: 1.8,
    stamina: 1.6,
    hustle: 1.9,
    overallDurability: 1.5,
    shotIQ: 1.7,
    offensiveConsistency: 1.8,
    hands: 2.2,
    intangibles: 2.2,
    potential: 1.0,
  },
};

export function buildEmptyAttributes() {
  const result = {};
  for (const [group, keys] of Object.entries(ATTRIBUTE_GROUPS)) {
    result[group] = {};
    for (const key of keys) {
      result[group][key] = null;
    }
  }
  return result;
}

export function hasAnyNumericAttribute(attributes) {
  if (!attributes) return false;
  for (const [group, keys] of Object.entries(ATTRIBUTE_GROUPS)) {
    const groupObj = attributes[group];
    if (!groupObj) continue;
    for (const key of keys) {
      const val = groupObj[key];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        return true;
      }
    }
  }
  return false;
}

function computePositionWeightedScore(attributes, position = 'SF') {
  const weights = POSITION_WEIGHTS[position] || POSITION_WEIGHTS.SF;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const [group, keys] of Object.entries(ATTRIBUTE_GROUPS)) {
    const groupObj = attributes?.[group] || {};
    for (const key of keys) {
      const val = groupObj[key];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        const w = weights[key] ?? 1;
        weightedSum += val * w;
        totalWeight += w;
      }
    }
  }

  if (totalWeight === 0) return null;
  return weightedSum / totalWeight;
}

/**
 * Calculates NBA 2K OVR based on primaryPosition (75%) and optional secondaryPosition (25%).
 * Returns null if isEvaluated is false or no numeric attributes are provided.
 */
export function calculateOvr(
  attributes,
  primaryPosition = 'SF',
  secondaryPosition = null,
  options = {}
) {
  const { isEvaluated = true, clampConfig = OVR_DISPLAY_CLAMP } = options;
  if (!isEvaluated || !hasAnyNumericAttribute(attributes)) {
    return null;
  }

  const primaryScore = computePositionWeightedScore(attributes, primaryPosition || 'SF');
  if (primaryScore === null) return null;

  let finalScore = primaryScore;
  if (secondaryPosition && POSITION_WEIGHTS[secondaryPosition] && secondaryPosition !== primaryPosition) {
    const secondaryScore = computePositionWeightedScore(attributes, secondaryPosition);
    if (secondaryScore !== null) {
      finalScore = primaryScore * 0.75 + secondaryScore * 0.25;
    }
  }

  let rounded = Math.round(finalScore);
  if (clampConfig?.enabled) {
    rounded = Math.max(clampConfig.min, Math.min(clampConfig.max, rounded));
  } else {
    rounded = Math.max(0, Math.min(100, rounded));
  }
  return rounded;
}

function getGroupAverage(groupObj, keys) {
  if (!groupObj) return null;
  let sum = 0;
  let count = 0;
  for (const k of keys) {
    const val = groupObj[k];
    if (typeof val === 'number' && !Number.isNaN(val)) {
      sum += val;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
}

/**
 * Aggregates the 7 NBA 2K attribute groups into 6 balanced Radar Axes:
 * Inside, Outside, Playmaking, Defense, Rebounding, Athleticism.
 * Intangibles & Mental subtly blends (15%) into each axis when present.
 */
export function calculateRadarAxes(attributes, isEvaluated = true) {
  const axesMeta = [
    { axis: 'Inside', key: 'insideScoring' },
    { axis: 'Outside', key: 'outsideScoring' },
    { axis: 'Playmaking', key: 'playmaking' },
    { axis: 'Defense', key: 'defense' },
    { axis: 'Rebounding', key: 'rebounding' },
    { axis: 'Athleticism', key: 'athleticism' },
  ];

  if (!isEvaluated || !hasAnyNumericAttribute(attributes)) {
    return axesMeta.map(({ axis, key }) => ({
      axis,
      groupKey: key,
      value: 0,
      rawValue: null,
      isTbe: true,
    }));
  }

  const mentalAvg = getGroupAverage(
    attributes?.intangiblesMental,
    ATTRIBUTE_GROUPS.intangiblesMental
  );

  return axesMeta.map(({ axis, key }) => {
    const groupAvg = getGroupAverage(attributes?.[key], ATTRIBUTE_GROUPS[key]);
    let blended = groupAvg;
    if (groupAvg !== null && mentalAvg !== null) {
      blended = groupAvg * 0.85 + mentalAvg * 0.15;
    } else if (groupAvg === null && mentalAvg !== null) {
      blended = mentalAvg;
    }
    const rounded = blended !== null ? Math.round(blended) : null;
    return {
      axis,
      groupKey: key,
      value: rounded ?? 0,
      rawValue: rounded,
      isTbe: rounded === null,
    };
  });
}

/**
 * Returns NBA 2K card tier token for styling borders & badges:
 * - 'tbe': Unevaluated / null
 * - 'bronze': < 70
 * - 'silver': 70–79
 * - 'gold': 80–84
 * - 'purple': 85–89
 * - 'galaxy': 90+
 */
export function getOvrTier(ovr, isEvaluated = true) {
  if (!isEvaluated || ovr === null || ovr === undefined) return 'tbe';
  if (ovr >= 90) return 'galaxy';
  if (ovr >= 85) return 'purple';
  if (ovr >= 80) return 'gold';
  if (ovr >= 70) return 'silver';
  return 'bronze';
}

/**
 * Future Stats-Assisted OVR Suggestion Stub
 * Will inspect real match box scores (TS%, 3P%, AST/TO, REB%, STL%, BLK%, +/-)
 * to recommend attribute adjustments & OVR updates when evaluationMode === 'stats_assisted'.
 */
export async function suggestRatingsFromStats(playerId) {
  return {
    playerId,
    status: 'coming_soon',
    evaluationMode: 'stats_assisted',
    suggestedOvr: null,
    suggestedAdjustments: {},
    message:
      'Stats-assisted OVR suggestion engine stub. Will compute attribute deltas once minimum tracked sample threshold (e.g. >= 5 tracked Box Score games) is reached.',
  };
}
