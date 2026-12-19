import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

export function signAuthToken(user) {
  const secret = process.env.JWT_SECRET || 'airumni_dev_fallback_secret_change_in_prod';
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      linkedPlayerId: user.linkedPlayerId ? String(user.linkedPlayerId) : null,
    },
    secret,
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const token = authHeader.slice(7).trim();
    const secret = process.env.JWT_SECRET || 'airumni_dev_fallback_secret_change_in_prod';
    const payload = jwt.verify(token, secret);

    const user = await User.findById(payload.sub).select('-passwordHash').lean();
    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }

    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin privileges required.' });
  }
  return next();
}

/**
 * Future Player Claim Profile Middleware (v2 ready):
 * Allows either an Admin OR a claimed `'player'` account whose `linkedPlayerId`
 * matches `req.params.id` to update personal profile fields ONLY.
 */
export function requireClaimedPlayerOrAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required.' });
  }
  if (req.user.role === 'admin') {
    return next();
  }
  if (
    req.user.role === 'player' &&
    req.user.linkedPlayerId &&
    String(req.user.linkedPlayerId) === String(req.params.id)
  ) {
    return next();
  }
  return res.status(403).json({
    message: 'You can only edit your own claimed player profile.',
  });
}
