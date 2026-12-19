import 'dotenv/config';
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

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (curl, mobile WebView, same-origin) or matching CLIENT_URL
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, true); // Flexible in local/LAN mobile testing; tighten in production if needed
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

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(
      `[Airumni Server] Connected to MongoDB (${mongoose.connection.host}/${mongoose.connection.name})`
    );
    app.listen(PORT, () => {
      console.log(`[Airumni Server] Listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('[Airumni Server] Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
