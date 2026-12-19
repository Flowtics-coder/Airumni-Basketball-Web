import express from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { requireAuth, signAuthToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/errorHandler.js';
import { loginSchema } from '../validators/schemas.js';

const router = express.Router();

// POST /api/auth/login
router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    return res.json({
      token,
      user: {
        _id: user._id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        linkedPlayerId: user.linkedPlayerId,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user });
});

/**
 * STUB ROUTE (v2 Ready): Player Claim Profile
 * In v2, players will receive a single-use `claimCode` from Admin to link their user
 * account (`role: 'player'`, `linkedPlayerId`) to their Player document (`claimStatus: 'claimed'`).
 */
router.post('/claim-profile', (_req, res) => {
  return res.status(501).json({
    status: 'coming_soon',
    message:
      'Player Claim Profile is coming soon. In v1, public stats are open to everyone and Admin manages all roster ratings & match records.',
  });
});

export default router;
