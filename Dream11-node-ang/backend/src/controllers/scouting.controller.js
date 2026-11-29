const scoutingService = require('../services/scouting.service');

async function getScoutingNotes(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const data = await scoutingService.getScoutingNotes(matchId);
    res.json({ success: true, message: 'Scouting notes retrieved successfully', data });
  } catch (error) {
    next(error);
  }
}

module.exports = { getScoutingNotes };
