const express = require('express');
const cors = require('cors');
const matchRoutes = require('./routes/match.routes');
const playerRoutes = require('./routes/player.routes');
const scoutingRoutes = require('./routes/scouting.routes');
const pitchRoutes = require('./routes/pitch.routes');
const aiRoutes = require('./routes/ai.routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:4200' }));
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (req, res) => res.json({ success: true, message: 'API is healthy', data: null }));
app.use('/api/matches', matchRoutes);
app.use('/api/matches', playerRoutes);
app.use('/api/matches', scoutingRoutes);
app.use('/api/matches', pitchRoutes);
app.use('/api/ai', aiRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
