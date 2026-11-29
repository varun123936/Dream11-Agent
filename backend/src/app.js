const express = require('express');
const cors = require('cors');
const matchRoutes = require('./routes/match.routes');
const playerRoutes = require('./routes/player.routes');
const scoutingRoutes = require('./routes/scouting.routes');
const pitchRoutes = require('./routes/pitch.routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:4200' }));
app.use(express.json());
app.use('/api/matches', matchRoutes);
app.use('/api/matches', playerRoutes);
app.use('/api/matches', scoutingRoutes);
app.use('/api/matches', pitchRoutes);
app.use(notFound);
app.use(errorHandler);
module.exports = app;
