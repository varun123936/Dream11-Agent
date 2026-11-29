const service = require('../services/player.service');
async function getPlayerStats(req, res, next) {
  try { res.json({ success: true, message: 'Player statistics retrieved successfully', data: await service.getPlayerStats(req.params.matchId) }); }
  catch (error) { next(error); }
}
module.exports = { getPlayerStats };
