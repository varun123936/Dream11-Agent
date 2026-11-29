const pitchService = require('../services/pitch.service');

async function getPitchReport(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const data = await pitchService.getPitchReport(matchId);
    if (!data) {
      return res.status(404).json({ success: false, message: 'Pitch report not found', data: null });
    }
    res.json({ success: true, message: 'Pitch report retrieved successfully', data });
  } catch (error) {
    next(error);
  }
}

module.exports = { getPitchReport };
