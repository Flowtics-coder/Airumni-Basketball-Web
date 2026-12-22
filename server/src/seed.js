import 'dotenv/config';
import dns from 'dns';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from './models/User.js';
import { Player } from './models/Player.js';
import { buildEmptyAttributes } from './services/ovrEngine.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/airumni';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@airumni.club').toLowerCase().trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'ChangeThisStrongPassword123!';

/**
 * Airumni Real Roster (8 Players):
 * - Official (Core): 4 players
 * - Official: 2 players
 * - Unofficial: 1 player
 * - Retired: 1 player
 *
 * All other personal info (jersey, position, height, weight, nickname, bio, archetype)
 * is intentionally left blank, and all 37 NBA 2K attributes are `null` (`TBE`).
 */
const INITIAL_PLAYERS = [
  // Official player (core)
  { fullName: 'Đàm Đức Phong', memberTier: 'core' },
  { fullName: 'Lê Phúc Thanh Sơn', memberTier: 'core' },
  { fullName: 'Vi Ngọc Minh', memberTier: 'core' },
  { fullName: 'Tào Quang Vinh', memberTier: 'core' },

  // Official player
  { fullName: 'Trần Tiến Đạt', memberTier: 'official' },
  { fullName: 'Ma Phương Nam', memberTier: 'official' },

  // Unofficial player
  { fullName: 'Lê Duy Hưng', memberTier: 'unofficial' },

  // Retired player
  { fullName: 'Nguyễn Gia Bảo', memberTier: 'retired' },
];

async function runSeed() {
  const shouldReset = process.argv.includes('--reset');

  try {
    try {
      await mongoose.connect(MONGO_URI);
    } catch (err) {
      if (
        MONGO_URI.startsWith('mongodb+srv://') &&
        /querySrv|ECONNREFUSED|ETIMEOUT|ENOTFOUND/i.test(err?.message || '')
      ) {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(MONGO_URI);
      } else {
        throw err;
      }
    }
    console.log(
      `[Seed] Connected to MongoDB (${mongoose.connection.host}/${mongoose.connection.name})`
    );

    // 1. Upsert Admin Account
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const admin = await User.findOneAndUpdate(
      { email: ADMIN_EMAIL },
      {
        email: ADMIN_EMAIL,
        passwordHash,
        displayName: 'Airumni Admin',
        role: 'admin',
        linkedPlayerId: null,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    console.log(`[Seed] Admin account ready: ${admin.email}`);

    // 2. Seed Airumni Roster (all other info blank, all 37 attributes null / TBE)
    if (shouldReset) {
      await Player.deleteMany({});
      console.log('[Seed] Cleared existing players (--reset flag passed).');
    }

    const existingCount = await Player.countDocuments();
    if (existingCount === 0) {
      const emptyAttrs = buildEmptyAttributes();
      const docs = INITIAL_PLAYERS.map((p) => ({
        fullName: p.fullName,
        nickname: '',
        jerseyNumber: null,
        memberTier: p.memberTier,
        primaryPosition: null,
        secondaryPosition: null,
        heightCm: null,
        weightKg: null,
        wingspanCm: null,
        archetype: '',
        avatarUrl: '',
        bio: '',
        retiredAt: p.memberTier === 'retired' ? new Date() : null,
        isEvaluated: false,
        evaluationMode: 'manual',
        ovr: null,
        attributes: emptyAttrs,
        badges: [],
        ratingHistory: [],
        claimStatus: 'unclaimed',
      }));

      await Player.insertMany(docs);
      console.log(
        `[Seed] Inserted ${docs.length} Airumni players (4 core, 2 official, 1 unofficial, 1 retired) — extra info blank & all 37 NBA 2K attributes set to null (TBE).`
      );
    } else {
      console.log(
        `[Seed] Players collection already has ${existingCount} player(s). Skipping player insert (use "npm run seed:reset" inside /server to reset players).`
      );
    }

    await mongoose.disconnect();
    console.log('[Seed] Completed successfully.');
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  }
}

runSeed();
