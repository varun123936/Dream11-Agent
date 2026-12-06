const matchService = require('./match.service');
const playerService = require('./player.service');
const scoutingService = require('./scouting.service');
const pitchService = require('./pitch.service');
const pythonAiService = require('./python-ai.service');

async function askMatchAssistant({ matchId, conversationId, message, history }) {
  const matches = await matchService.getMatches();
  const match = matches.find(item => item.match_id === matchId);
  if (!match) {
    const error = new Error('Match not found');
    error.status = 404;
    throw error;
  }

  const [squads, playerStats, scoutingNotes, pitchReport] = await Promise.all([
    matchService.getSquads(matchId),
    playerService.getPlayerStats(matchId),
    scoutingService.getScoutingNotes(matchId),
    pitchService.getPitchReport(matchId)
  ]);

  const result = await pythonAiService.chat({
    match_id: matchId,
    conversation_id: conversationId,
    message,
    history,
    context: pythonAiService.createChatContext(
      match,
      squads,
      playerStats,
      scoutingNotes,
      pitchReport
    )
  });

  console.info('[AI chat] Python tools used:', result.tools_used);
  return result;
}

module.exports = { askMatchAssistant };
