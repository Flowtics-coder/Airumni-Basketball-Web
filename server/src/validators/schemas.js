import { z } from 'zod';

const nullableAttr = z.number().min(0).max(100).nullable().optional();
const nullableNum = z.number().nullable().optional();

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const playerSchema = z.object({
  fullName: z.string().min(1).max(100),
  nickname: z.string().max(60).optional().default(''),
  jerseyNumber: z.number().int().min(0).max(99).nullable().optional(),
  memberTier: z.enum(['core', 'official', 'unofficial', 'retired']).optional().default('official'),
  primaryPosition: z.enum(['PG', 'SG', 'SF', 'PF', 'C']).nullable().optional().default(null),
  secondaryPosition: z.enum(['PG', 'SG', 'SF', 'PF', 'C']).nullable().optional().default(null),
  heightCm: z.number().min(120).max(250).nullable().optional(),
  weightKg: z.number().min(35).max(200).nullable().optional(),
  wingspanCm: z.number().min(120).max(270).nullable().optional(),
  preferredHand: z.enum(['right', 'left', 'ambidextrous']).nullable().optional(),
  shoeSize: z.string().max(20).optional(),
  archetype: z.string().max(100).optional().default(''),
  avatarUrl: z.string().optional().default(''),
  bio: z.string().max(1500).optional().default(''),
  socialLinks: z
    .object({
      instagram: z.string().optional().default(''),
      tiktok: z.string().optional().default(''),
      facebook: z.string().optional().default(''),
    })
    .optional(),
  retiredAt: z.string().datetime().nullable().optional(),
  isEvaluated: z.boolean().optional().default(false),
  evaluationMode: z.enum(['manual', 'stats_assisted']).optional().default('manual'),
  ratingNote: z.string().max(240).optional(),
  attributes: z
    .object({
      insideScoring: z
        .object({
          closeShot: nullableAttr,
          drivingLayup: nullableAttr,
          standingDunk: nullableAttr,
          drivingDunk: nullableAttr,
          postHook: nullableAttr,
          postFade: nullableAttr,
          postControl: nullableAttr,
          drawFoul: nullableAttr,
        })
        .optional(),
      outsideScoring: z
        .object({
          midRangeShot: nullableAttr,
          threePointShot: nullableAttr,
          freeThrow: nullableAttr,
        })
        .optional(),
      playmaking: z
        .object({
          passAccuracy: nullableAttr,
          ballHandle: nullableAttr,
          speedWithBall: nullableAttr,
          passIQ: nullableAttr,
          passVision: nullableAttr,
        })
        .optional(),
      defense: z
        .object({
          interiorDefense: nullableAttr,
          perimeterDefense: nullableAttr,
          steal: nullableAttr,
          block: nullableAttr,
          helpDefenseIQ: nullableAttr,
          passPerception: nullableAttr,
          defensiveConsistency: nullableAttr,
        })
        .optional(),
      rebounding: z
        .object({
          offensiveRebound: nullableAttr,
          defensiveRebound: nullableAttr,
        })
        .optional(),
      athleticism: z
        .object({
          speed: nullableAttr,
          agility: nullableAttr,
          strength: nullableAttr,
          vertical: nullableAttr,
          stamina: nullableAttr,
          hustle: nullableAttr,
          overallDurability: nullableAttr,
        })
        .optional(),
      intangiblesMental: z
        .object({
          shotIQ: nullableAttr,
          offensiveConsistency: nullableAttr,
          hands: nullableAttr,
          intangibles: nullableAttr,
          potential: nullableAttr,
        })
        .optional(),
    })
    .optional(),
  badges: z
    .array(
      z.object({
        name: z.string().min(1),
        tier: z.enum(['bronze', 'silver', 'gold', 'hof']).default('bronze'),
        category: z.string().optional().default('general'),
      })
    )
    .optional(),
  ratingHistory: z
    .array(
      z.object({
        date: z.union([z.string(), z.date()]).optional(),
        ovr: z.number().min(0).max(100),
        source: z.enum(['manual', 'stats_auto']).optional().default('manual'),
        note: z.string().optional().default(''),
      })
    )
    .optional(),
});

export const scoringConfigZod = z.object({
  pointSystem: z.enum(['1_2', '2_3']).default('1_2'),
  targetScore: z.number().int().min(1).max(300).nullable().optional().default(11),
  winByTwo: z.boolean().optional().default(false),
});

export const timerConfigZod = z.object({
  isTimed: z.boolean().optional().default(false),
  periods: z.union([z.literal(1), z.literal(2), z.literal(4)]).optional().default(1),
  periodDurationSec: z.number().int().min(30).max(7200).optional().default(600),
  clockType: z.enum(['running', 'stop']).optional().default('stop'),
  shotClockSec: z.number().int().nullable().optional().default(null),
  useTargetWithTimer: z.boolean().optional().default(false),
});

export const boxScoreRowZod = z.object({
  playerId: z.string().nullable().optional(),
  guestTempId: z.string().nullable().optional(),
  side: z.enum(['A', 'B', 'our']).optional().default('our'),
  isStarter: z.boolean().optional().default(false),
  minutesSec: nullableNum,
  insideFgm: nullableNum,
  insideFga: nullableNum,
  outsideFgm: nullableNum,
  outsideFga: nullableNum,
  ftm: nullableNum,
  fta: nullableNum,
  pts: z.number().optional().default(0),
  autoCalcPts: z.boolean().optional(),
  oreb: nullableNum,
  dreb: nullableNum,
  reb: z.number().optional().default(0),
  ast: z.number().optional().default(0),
  stl: z.number().optional().default(0),
  blk: z.number().optional().default(0),
  blka: nullableNum,
  tov: z.number().optional().default(0),
  pf: z.number().optional().default(0),
  fd: nullableNum,
  plusMinus: nullableNum,
  ptsFastBreak: nullableNum,
  ptsOffTurnovers: nullableNum,
  ptsInPaint: nullableNum,
  ptsSecondChance: nullableNum,
  deflections: nullableNum,
  looseBallsRecovered: nullableNum,
  chargesDrawn: nullableNum,
  screenAssists: nullableNum,
  contestedShots2pt: nullableNum,
  contestedShots3pt: nullableNum,
  boxOuts: nullableNum,
});

export const tournamentCreateSchema = z.object({
  name: z.string().min(1).max(140),
  description: z.string().max(1500).optional().default(''),
  startDate: z.string().optional(),
  endDate: z.string().nullable().optional(),
  status: z.enum(['upcoming', 'ongoing', 'completed']).optional().default('ongoing'),
  format: z.enum(['1v1', '2v2', '3v3', 'kotc', '2v2_individual']),
  mode: z.enum(['round_robin', 'single_elim', 'double_elim', 'rotating_pairs', 'kotc_session']),
  scoringConfig: scoringConfigZod.optional(),
  timerConfig: timerConfigZod.optional(),
  kotcConfig: z
    .object({
      variant: z.enum(['1v1_queue', '1v2_cutthroat']).default('1v2_cutthroat'),
      onScoreAction: z.enum(['rotate_next', 'stay_on_offense']).optional(),
      winCondition: z.enum(['target_score', 'timer_end', 'manual_end']).optional().default('target_score'),
      initialQueuePlayerIds: z.array(z.string()).optional().default([]),
    })
    .nullable()
    .optional(),
  rosterPlayerIds: z.array(z.string()).optional().default([]),
  entries: z
    .array(
      z.object({
        _id: z.string().optional(),
        name: z.string().min(1),
        playerIds: z.array(z.string()),
      })
    )
    .optional()
    .default([]),
  awards: z
    .object({
      championEntryId: z.string().nullable().optional(),
      championPlayerIds: z.array(z.string()).optional(),
      mvpPlayerId: z.string().nullable().optional(),
      topScorerPlayerId: z.string().nullable().optional(),
      notes: z.string().optional(),
    })
    .optional(),
  autoGenerateSchedule: z.boolean().optional().default(false),
});

export const kotcActionSchema = z.object({
  type: z.enum(['score', 'rebound', 'oob_stop', 'undo']),
  shotKind: z.enum(['inside', 'outside']).optional(),
  actorPlayerId: z.string().nullable().optional(),
});

export const timerActionSchema = z.object({
  action: z.enum([
    'start',
    'pause',
    'reset_period',
    'next_period',
    'start_ot',
    'reset_shot_clock',
    'set_elapsed_ms',
  ]),
  shotClockSec: z.number().int().nullable().optional(),
  elapsedMs: z.number().min(0).optional(),
});
