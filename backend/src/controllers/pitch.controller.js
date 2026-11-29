const service = require('../services/pitch.service');
const pythonAiService = require('../services/python-ai.service');
async function getPitchReport(req, res, next) {
  try {
    const matchId = Number(req.params.matchId);
    const report = await service.getPitchReport(matchId);
    if (!report) return res.status(404).json({ success: false, message: 'Pitch report not found', data: null });
    await pythonAiService.processPitchReport(matchId, report);
    res.json({ success: true, message: 'Pitch report retrieved successfully', data: report });
  } catch (error) { next(error); }
}
module.exports = { getPitchReport };
