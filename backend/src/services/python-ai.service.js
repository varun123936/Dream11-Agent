const axios = require('axios');

const client = axios.create({
  baseURL: process.env.PYTHON_AI_BASE_URL || 'http://127.0.0.1:8000',
  timeout: 5000,
  headers: { 'Content-Type': 'application/json' }
});

async function callTool(path, payload) {
  try {
    const response = await client.post(`/api/v1/tools/${path}`, payload);
    if (!response.data?.success) {
      const error = new Error('Python tool returned an unsuccessful response');
      error.status = 502;
      throw error;
    }
    return response.data.data;
  } catch (error) {
    if (error.code === 'ECONNREFUSED' || error.code === 'ECONNABORTED') {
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

function processMatchSquads(match, players) {
  return callTool('match-squads', {
    match: {
      match_id: match.match_id,
      team1: match.team1_code,
      team2: match.team2_code,
      venue: match.venue,
      match_date: new Date(match.match_date).toISOString().slice(0, 10)
    },
    players: players.map(player => ({
      player_id: player.player_id,
      player_name: player.player_name,
      team: player.team_code,
      role: player.primary_role,
      selection_type: player.selection_type,
      is_wicketkeeper: Boolean(player.is_wicketkeeper),
      availability_status: player.availability_status
    }))
  });
}

function processPlayerStats(matchId, players) {
  return callTool('player-stats', {
    match_id: matchId,
    players: players.map(player => ({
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
    }))
  });
}

function processScoutingNotes(matchId, notes) {
  return callTool('search-form', {
    match_id: matchId,
    scouting_notes: notes.map(note => ({
      note_id: note.note_id,
      player_id: note.player_id,
      player_name: note.player_name,
      team: note.team_code,
      note_type: note.note_type,
      note_text: note.note_text,
      source_name: note.source_name,
      data_type: note.data_type
    }))
  });
}

function processPitchReport(matchId, pitchReport) {
  return callTool('pitch-report', {
    match_id: matchId,
    pitch_report: {
      pitch_summary: pitchReport.pitch_summary,
      batting_friendly: pitchReport.batting_friendly,
      pace_friendly: pitchReport.pace_friendly,
      spin_friendly: pitchReport.spin_friendly,
      dew_factor: pitchReport.dew_factor,
      expected_first_innings_score: pitchReport.expected_first_innings_score,
      source_name: pitchReport.source_name,
      data_type: pitchReport.data_type
    }
  });
}

module.exports = {
  processMatchSquads,
  processPlayerStats,
  processScoutingNotes,
  processPitchReport
};
