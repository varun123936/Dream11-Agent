const service = require('../services/match.service');

async function getMatches(req, res, next) {
  try { res.json({ success: true, message: 'Matches retrieved successfully', data: await service.getMatches() }); }
  catch (error) { next(error); }
}

async function getSquads(req, res, next) {
  try { res.json({ success: true, message: 'Match squads retrieved successfully', data: await service.getSquads(req.params.matchId) }); }
  catch (error) { next(error); }
}

module.exports = { getMatches, getSquads };
