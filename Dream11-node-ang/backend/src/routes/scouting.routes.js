const express = require('express');
const controller = require('../controllers/scouting.controller');

const router = express.Router();
router.get('/:matchId/scouting-notes', controller.getScoutingNotes);

module.exports = router;
