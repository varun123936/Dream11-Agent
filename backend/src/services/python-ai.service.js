const axios = require('axios');

const client = axios.create({
  baseURL: process.env.PYTHON_AI_BASE_URL || 'http://127.0.0.1:8000',
  timeout: 5000,
  headers: { 'Content-Type': 'application/json' }
});

async function callPython(path, payload, timeout = 5000) {
  try {
    const response = await client.post(`/api/v1/${path}`, payload, { timeout });
    if (!response.data?.success) {
      const error = new Error('Python AI service returned an unsuccessful response');
      error.status = 502;
      throw error;
    }
    return response.data.data;
  } catch (error) {
    if (['ECONNABORTED', 'ETIMEDOUT'].includes(error.code)) {
      const timeoutError = new Error('Python AI service request timed out');
      timeoutError.status = 504;
      throw timeoutError;
    }

    if (error.code === 'ECONNREFUSED') {
      const unavailable = new Error('Python AI service is unavailable');
      unavailable.status = 503;
      throw unavailable;
    }

    if (error.response) {
      const validationError = new Error(
        error.response.data?.error?.message || 'Python AI service rejected the request'
      );
      validationError.status = error.response.status === 422 ? 400 : error.response.status;
      throw validationError;
    }

    throw error;
  }
}

function callTool(path, payload) {
  return callPython(`tools/${path}`, payload);
}

function formatMatchDate(matchDate) {
  return matchDate instanceof Date
    ? matchDate.toISOString().slice(0, 10)
    : String(matchDate).slice(0, 10);
}

function toMatchInput(match) {
  return {
    match_id: match.match_id,
    team1: match.team1_code,
    team2: match.team2_code,
    venue: match.venue,
    match_date: formatMatchDate(match.match_date)
  };
}

function toSquadPlayer(player) {
  return {
    player_id: player.player_id,
    player_name: player.player_name,
    team: player.team_code,
    role: player.primary_role,
    selection_type: player.selection_type,
    is_wicketkeeper: Boolean(player.is_wicketkeeper),
    availability_status: player.availability_status
  };
}

function toStatsPlayer(player) {
  return {
    player_id: player.player_id,
    player_name: player.player_name,
    team: player.team_code,
    role: player.primary_role,
    matches_played: player.matches_played,
    runs_scored: player.runs_scored,
    batting_average: player.batting_average === null ? null : Number(player.batting_average),
    strike_rate: player.strike_rate === null ? null : Number(player.strike_rate),
    wickets_taken: player.wickets_taken,
    bowling_average: player.bowling_average === null ? null : Number(player.bowling_average),
    economy_rate: player.economy_rate === null ? null : Number(player.economy_rate),
    recent_fantasy_points: player.recent_fantasy_points,
    data_type: player.data_type
  };
}

function toScoutingNote(note) {
  return {
    note_id: note.note_id,
    player_id: note.player_id,
    player_name: note.player_name,
    team: note.team_code,
    note_type: note.note_type,
    note_text: note.note_text,
    source_name: note.source_name,
    data_type: note.data_type
  };
}

function toPitchReport(report) {
  if (!report) return null;
  return {
    pitch_summary: report.pitch_summary,
    batting_friendly: report.batting_friendly,
    pace_friendly: report.pace_friendly,
    spin_friendly: report.spin_friendly,
    dew_factor: report.dew_factor,
    expected_first_innings_score: report.expected_first_innings_score,
    source_name: report.source_name,
    data_type: report.data_type
  };
}

function processMatchSquads(match, players) {
  return callTool('match-squads', {
    match: toMatchInput(match),
    players: players.map(toSquadPlayer)
  });
}

function processPlayerStats(matchId, players) {
  return callTool('player-stats', {
    match_id: matchId,
    players: players.map(toStatsPlayer)
  });
}

function processScoutingNotes(matchId, notes) {
  return callTool('search-form', {
    match_id: matchId,
    scouting_notes: notes.map(toScoutingNote)
  });
}

function processPitchReport(matchId, pitchReport) {
  return callTool('pitch-report', {
    match_id: matchId,
    pitch_report: toPitchReport(pitchReport)
  });
}

function chat(payload) {
  return callPython('ai/chat', payload, 45000);
}

function createChatContext(match, squads, playerStats, scoutingNotes, pitchReport) {
  return {
    match: toMatchInput(match),
    squads: squads.map(toSquadPlayer),
    player_stats: playerStats.map(toStatsPlayer),
    scouting_notes: scoutingNotes.map(toScoutingNote),
    pitch_report: toPitchReport(pitchReport)
  };
}

module.exports = {
  processMatchSquads,
  processPlayerStats,
  processScoutingNotes,
  processPitchReport,
  chat,
  createChatContext
};
