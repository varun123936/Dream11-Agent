const matchService = require('../services/match.service');

async function getMatches(req, res, next) {
  try {
    const data = await matchService.getMatches();
    res.json({ success: true, message: 'Matches retrieved successfully', data });
  } catch (error) {
    next(error);
  }
}

async function getSquads(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const match = await matchService.getMatchById(matchId);
    if (!match) {
      return res.status(404).json({ success: false, message: 'Match not found', data: null });
    }
    const squads = await matchService.getSquads(matchId);
    res.json({ success: true, message: 'Match squads retrieved successfully', data: squads });
  } catch (error) {
    next(error);
  }
}

module.exports = { getMatches, getSquads };
