const express = require('express');
const controller = require('../controllers/match.controller');

const router = express.Router();
router.get('/', controller.getMatches);
router.get('/:matchId/squads', controller.getSquads);

module.exports = router;
