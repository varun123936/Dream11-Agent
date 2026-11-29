const express = require('express');
const controller = require('../controllers/player.controller');

const router = express.Router();
router.get('/:matchId/player-stats', controller.getPlayerStats);

module.exports = router;
