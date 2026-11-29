const service = require('../services/pitch.service');
async function getPitchReport(req, res, next) {
  try {
    const data = await service.getPitchReport(req.params.matchId);
    if (!data) return res.status(404).json({ success: false, message: 'Pitch report not found', data: null });
    res.json({ success: true, message: 'Pitch report retrieved successfully', data });
  } catch (error) { next(error); }
}
module.exports = { getPitchReport };
