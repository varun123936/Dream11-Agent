const service = require('../services/scouting.service');

const pythonAiService = require('../services/python-ai.service');
async function getScoutingNotes(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const notes = await service.getScoutingNotes(matchId);
    await pythonAiService.processScoutingNotes(matchId, notes);
    res.json({ success: true, message: 'Scouting notes retrieved successfully', data: notes });
  }
  catch (error) { next(error); }
}
module.exports = { getScoutingNotes };
