const express = require('express');
const controller = require('../controllers/pitch.controller');

const router = express.Router();
router.get('/:matchId/pitch-report', controller.getPitchReport);

module.exports = router;
