const service = require('../services/scouting.service');
async function getScoutingNotes(req, res, next) {
  try { res.json({ success: true, message: 'Scouting notes retrieved successfully', data: await service.getScoutingNotes(req.params.matchId) }); }
  catch (error) { next(error); }
}
module.exports = { getScoutingNotes };
