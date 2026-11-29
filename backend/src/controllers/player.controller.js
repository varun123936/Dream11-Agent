const service = require('../services/player.service');
const pythonAiService = require('../services/python-ai.service');
async function getPlayerStats(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const playerStats = await service.getPlayerStats(matchId);
    await pythonAiService.processPlayerStats(matchId, playerStats);
    res.json({ success: true, message: 'Player statistics retrieved successfully', data: playerStats });
  }
  catch (error) { next(error); }
}
module.exports = { getPlayerStats };
