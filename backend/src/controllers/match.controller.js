const service = require('../services/match.service');
const pythonAiService = require('../services/python-ai.service');

async function getMatches(req, res, next) {
  try { res.json({ success: true, message: 'Matches retrieved successfully', data: await service.getMatches() }); }
  catch (error) { next(error); }
}

async function getSquads(req, res, next) {
  try {
    const matches = await service.getMatches();
    const match = matches.find(item => item.match_id === Number(req.params.matchId));
    if (!match) {
      return res.status(404).json({ success: false, message: 'Match not found', data: null });
    }
    const squads = await service.getSquads(req.params.matchId);
    await pythonAiService.processMatchSquads(match, squads);
    res.json({ success: true, message: 'Match squads retrieved successfully', data: squads });
  }
  catch (error) { next(error); }
}

module.exports = { getMatches, getSquads };
