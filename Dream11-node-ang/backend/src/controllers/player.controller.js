const playerService = require('../services/player.service');

async function getPlayerStats(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const data = await playerService.getPlayerStats(matchId);
    res.json({ success: true, message: 'Player statistics retrieved successfully', data });
  } catch (error) {
    next(error);
  }
}

module.exports = { getPlayerStats };
