/**
 * Client-side 1:1 mirror of server/src/services/ovrEngine.js
 * Keeps pure OVR & 6-Axis Radar calculations identical on client & server
 * while allowing /client to build standalone on any static host (Vercel/Netlify).
 */

export const OVR_DISPLAY_CLAMP = {
  enabled: false, // Toggle true to clamp displayed OVR to NBA 2K's 25–99 ceiling/floor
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

export const POSITION_WEIGHTS = {
  PG: {
    closeShot: 1.5, drivingLayup: 2.4, standingDunk: 0.1, drivingDunk: 0.9,
    postHook: 0.1, postFade: 0.3, postControl: 0.3, drawFoul: 1.6,
    midRangeShot: 2.0, threePointShot: 2.6, freeThrow: 1.5,
    passAccuracy: 2.8, ballHandle: 3.0, speedWithBall: 2.8, passIQ: 2.6, passVision: 2.6,
    interiorDefense: 0.3, perimeterDefense: 2.2, steal: 1.9, block: 0.2,
    helpDefenseIQ: 1.4, passPerception: 1.8, defensiveConsistency: 1.6,
    offensiveRebound: 0.3, defensiveRebound: 0.9,
    speed: 2.5, agility: 2.5, strength: 0.7, vertical: 1.2, stamina: 2.0, hustle: 1.6, overallDurability: 1.2,
    shotIQ: 2.0, offensiveConsistency: 2.2, hands: 1.6, intangibles: 2.2, potential: 1.0,
  },
  SG: {
    closeShot: 1.7, drivingLayup: 2.5, standingDunk: 0.2, drivingDunk: 1.7,
    postHook: 0.2, postFade: 0.8, postControl: 0.5, drawFoul: 1.8,
    midRangeShot: 2.4, threePointShot: 2.8, freeThrow: 1.7,
    passAccuracy: 1.8, ballHandle: 2.3, speedWithBall: 2.3, passIQ: 1.7, passVision: 1.5,
    interiorDefense: 0.5, perimeterDefense: 2.3, steal: 1.8, block: 0.5,
    helpDefenseIQ: 1.5, passPerception: 1.7, defensiveConsistency: 1.7,
    offensiveRebound: 0.5, defensiveRebound: 1.1,
    speed: 2.4, agility: 2.4, strength: 1.0, vertical: 1.8, stamina: 2.0, hustle: 1.6, overallDurability: 1.2,
    shotIQ: 2.2, offensiveConsistency: 2.4, hands: 1.7, intangibles: 2.2, potential: 1.0,
  },
  SF: {
    closeShot: 1.9, drivingLayup: 2.2, standingDunk: 0.8, drivingDunk: 2.0,
    postHook: 0.6, postFade: 1.2, postControl: 1.1, drawFoul: 1.8,
    midRangeShot: 2.1, threePointShot: 2.2, freeThrow: 1.5,
    passAccuracy: 1.6, ballHandle: 1.8, speedWithBall: 1.8, passIQ: 1.6, passVision: 1.4,
    interiorDefense: 1.4, perimeterDefense: 2.3, steal: 1.7, block: 1.1,
    helpDefenseIQ: 1.8, passPerception: 1.7, defensiveConsistency: 1.8,
    offensiveRebound: 1.1, defensiveRebound: 1.8,
    speed: 2.0, agility: 2.0, strength: 1.7, vertical: 1.9, stamina: 1.9, hustle: 1.8, overallDurability: 1.3,
    shotIQ: 2.0, offensiveConsistency: 2.1, hands: 1.8, intangibles: 2.2, potential: 1.0,
  },
  PF: {
    closeShot: 2.3, drivingLayup: 1.6, standingDunk: 1.9, drivingDunk: 1.8,
    postHook: 1.7, postFade: 1.7, postControl: 1.9, drawFoul: 1.7,
    midRangeShot: 1.7, threePointShot: 1.6, freeThrow: 1.3,
    passAccuracy: 1.3, ballHandle: 1.0, speedWithBall: 1.0, passIQ: 1.3, passVision: 1.1,
    interiorDefense: 2.4, perimeterDefense: 1.5, steal: 1.1, block: 2.1,
    helpDefenseIQ: 2.2, passPerception: 1.4, defensiveConsistency: 1.9,
    offensiveRebound: 2.3, defensiveRebound: 2.6,
    speed: 1.4, agility: 1.4, strength: 2.4, vertical: 1.9, stamina: 1.7, hustle: 1.9, overallDurability: 1.4,
    shotIQ: 1.8, offensiveConsistency: 1.9, hands: 2.0, intangibles: 2.2, potential: 1.0,
  },
  C: {
    closeShot: 2.6, drivingLayup: 1.1, standingDunk: 2.5, drivingDunk: 1.3,
    postHook: 2.3, postFade: 1.6, postControl: 2.4, drawFoul: 1.8,
    midRangeShot: 1.2, threePointShot: 0.9, freeThrow: 1.1,
    passAccuracy: 1.2, ballHandle: 0.4, speedWithBall: 0.4, passIQ: 1.2, passVision: 1.0,
    interiorDefense: 2.9, perimeterDefense: 0.8, steal: 0.7, block: 2.8,
    helpDefenseIQ: 2.4, passPerception: 1.2, defensiveConsistency: 2.0,
    offensiveRebound: 2.8, defensiveRebound: 3.0,
    speed: 0.9, agility: 0.9, strength: 2.8, vertical: 1.8, stamina: 1.6, hustle: 1.9, overallDurability: 1.5,
    shotIQ: 1.7, offensiveConsistency: 1.8, hands: 2.2, intangibles: 2.2, potential: 1.0,
  },
};

export function buildEmptyAttributes() {
  const result = {};
  for (const [group, keys] of Object.entries(ATTRIBUTE_GROUPS)) {
    result[group] = {};
    for (const key of keys) result[group][key] = null;
  }
  return result;
}

export function buildBaselineAttributes(defaultVal = 75) {
  const result = {};
  for (const [group, keys] of Object.entries(ATTRIBUTE_GROUPS)) {
    result[group] = {};
    for (const key of keys) result[group][key] = defaultVal;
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
      if (typeof val === 'number' && !Number.isNaN(val)) return true;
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
  return totalWeight > 0 ? weightedSum / totalWeight : null;
}

export function calculateOvr(
  attributes,
  primaryPosition = 'SF',
  secondaryPosition = null,
  options = {}
) {
  const { isEvaluated = true, clampConfig = OVR_DISPLAY_CLAMP } = options;
  if (!isEvaluated || !hasAnyNumericAttribute(attributes)) return null;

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

export function getOvrTier(ovr, isEvaluated = true) {
  if (!isEvaluated || ovr === null || ovr === undefined) return 'tbe';
  if (ovr >= 90) return 'galaxy';
  if (ovr >= 85) return 'purple';
  if (ovr >= 80) return 'gold';
  if (ovr >= 70) return 'silver';
  return 'bronze';
}

export function getOvrTierTheme(ovr, isEvaluated = true, memberTier = 'official') {
  const tier = getOvrTier(ovr, isEvaluated);

  // Retired uses a calm monochrome slate tone (gold reserved for future Hall of Famers)
  if (memberTier === 'retired' && tier === 'tbe') {
    return {
      tier: 'retired_tbe',
      border: 'border-slate-300 dark:border-slate-700/80',
      badgeBg: 'bg-slate-200 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700',
      glow: 'hover:border-slate-400 dark:hover:border-slate-500',
      accentText: 'text-slate-500 dark:text-slate-400',
    };
  }

  // Official players (core & official) get a crisp, bold solid border even while TBE
  if ((memberTier === 'core' || memberTier === 'official') && tier === 'tbe') {
    return {
      tier: 'official_tbe',
      border: 'border-slate-400 dark:border-slate-400/80 shadow-sm shadow-black/20',
      badgeBg: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-amber-400 border border-slate-300 dark:border-amber-500/40',
      glow: 'hover:border-amber-500 dark:hover:border-amber-400',
      accentText: 'text-slate-600 dark:text-slate-300',
    };
  }

  switch (tier) {
    case 'galaxy':
      return {
        tier,
        border: 'border-cyan-400 dark:border-cyan-400 shadow-2k-galaxy',
        badgeBg: 'bg-gradient-to-br from-cyan-400 via-fuchsia-500 to-indigo-500 text-white',
        glow: 'hover:border-cyan-300',
        accentText: 'text-cyan-500 dark:text-cyan-300',
      };
    case 'purple':
      return {
        tier,
        border: 'border-purple-500 dark:border-purple-400 shadow-2k-purple',
        badgeBg: 'bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white',
        glow: 'hover:border-purple-400',
        accentText: 'text-purple-600 dark:text-purple-300',
      };
    case 'gold':
      return {
        tier,
        border: 'border-amber-400 dark:border-amber-400 shadow-2k-gold',
        badgeBg: 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-500 text-slate-950',
        glow: 'hover:border-amber-300',
        accentText: 'text-amber-600 dark:text-amber-400',
      };
    case 'silver':
      return {
        tier,
        border: 'border-slate-400 dark:border-slate-300/70',
        badgeBg: 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-slate-900',
        glow: 'hover:border-slate-300',
        accentText: 'text-slate-600 dark:text-slate-300',
      };
    case 'bronze':
      return {
        tier,
        border: 'border-orange-700/70 dark:border-orange-600/60',
        badgeBg: 'bg-gradient-to-br from-amber-700 to-orange-800 text-amber-100',
        glow: 'hover:border-orange-500',
        accentText: 'text-orange-700 dark:text-orange-400',
      };
    default:
      return {
        tier: 'tbe',
        border: 'border-slate-200 dark:border-slate-800 border-dashed',
        badgeBg: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-amber-400 border border-slate-300 dark:border-amber-500/30',
        glow: 'hover:border-amber-500/50',
        accentText: 'text-slate-500 dark:text-slate-400',
      };
  }
}

export function getAttributeColorClasses(val) {
  if (val === null || val === undefined) {
    return {
      bar: 'bg-slate-300 dark:bg-slate-800',
      text: 'text-slate-400 dark:text-slate-500',
    };
  }
  if (val >= 90) {
    return {
      bar: 'bg-gradient-to-r from-emerald-400 to-cyan-400',
      text: 'text-cyan-600 dark:text-cyan-300',
    };
  }
  if (val >= 80) {
    return {
      bar: 'bg-emerald-500',
      text: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (val >= 70) {
    return {
      bar: 'bg-amber-500',
      text: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (val >= 60) {
    return {
      bar: 'bg-orange-500',
      text: 'text-orange-600 dark:text-orange-400',
    };
  }
  return {
    bar: 'bg-rose-500',
    text: 'text-rose-600 dark:text-rose-400',
  };
}
