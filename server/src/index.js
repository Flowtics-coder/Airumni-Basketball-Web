import 'dotenv/config';
import dns from 'dns';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import authRoutes from './routes/authRoutes.js';
import playerRoutes from './routes/playerRoutes.js';
import tournamentRoutes from './routes/tournamentRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import friendlyRoutes from './routes/friendlyRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
const PORT = Number(process.env.PORT || 5000);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/airumni';

const normalizeOrigin = (url) => url.trim().replace(/\/+$/, '');
const allowedOrigins = Array.from(
  new Set([
    ...(process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')
      .map(normalizeOrigin)
      .filter(Boolean),
    'http://localhost:5173',
  ])
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, mobile WebView, health checks) or allowed origins
      if (
        !origin ||
        allowedOrigins.includes('*') ||
        allowedOrigins.includes(normalizeOrigin(origin))
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    team: 'Airumni',
    dbState: mongoose.connection.readyState,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/friendlies', friendlyRoutes);
app.use('/api/stats', statsRoutes);

app.use(errorHandler);

async function connectMongoWithSrvFallback(uri) {
  try {
    await mongoose.connect(uri);
  } catch (err) {
    const isSrvDnsErr =
      uri.startsWith('mongodb+srv://') &&
      /querySrv|ECONNREFUSED|ETIMEOUT|ENOTFOUND/i.test(err?.message || '');
    if (!isSrvDnsErr) throw err;
    console.warn(
      '[Airumni Server] Local DNS SRV lookup failed; retrying with public DNS fallback (8.8.8.8, 1.1.1.1)...'
    );
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(uri);
  }
}

async function startServer() {
  try {
    await connectMongoWithSrvFallback(MONGO_URI);
    console.log(
      `[Airumni Server] Connected to MongoDB (${mongoose.connection.host}/${mongoose.connection.name})`
    );
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`[Airumni Server] Listening on http://0.0.0.0:${PORT}`);
    });
  } catch (err) {
    console.error('[Airumni Server] Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
