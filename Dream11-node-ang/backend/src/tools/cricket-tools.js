const matchService = require('../services/match.service');
const playerService = require('../services/player.service');
const scoutingService = require('../services/scouting.service');
const pitchService = require('../services/pitch.service');

function formatMatchSquads(match, players) {
  const teams = new Map([
    [match.team1_code, []],
    [match.team2_code, []]
  ]);

  for (const player of players) {
    if (!teams.has(player.team_code)) teams.set(player.team_code, []);
    teams.get(player.team_code).push({
      player_id: player.player_id,
      player_name: player.player_name,
      role: player.primary_role,
      selection_type: player.selection_type,
      is_wicketkeeper: Boolean(player.is_wicketkeeper),
      availability_status: player.availability_status
    });
  }

  return {
    match_id: match.match_id,
    total_players: players.length,
    teams: [...teams].map(([team, squad]) => ({ team, players: squad }))
  };
}

function formatPlayerStats(matchId, players) {
  return {
    match_id: matchId,
    players: players.map(player => ({
      player_id: player.player_id,
      player_name: player.player_name,
      team: player.team_code,
      role: player.primary_role,
      statistics: {
        matches_played: player.matches_played,
        runs_scored: player.runs_scored,
        batting_average: player.batting_average === null ? null : Number(player.batting_average),
        strike_rate: player.strike_rate === null ? null : Number(player.strike_rate),
        wickets_taken: player.wickets_taken,
        bowling_average: player.bowling_average === null ? null : Number(player.bowling_average),
        economy_rate: player.economy_rate === null ? null : Number(player.economy_rate),
        recent_fantasy_points: player.recent_fantasy_points || [],
        data_type: player.data_type || 'DEMO'
      }
    }))
  };
}

function formatSearchForm(matchId, scoutingNotes) {
  return {
    match_id: matchId,
    total_notes: scoutingNotes.length,
    scouting_notes: scoutingNotes.map(note => ({
      note_id: note.note_id,
      player_id: note.player_id,
      player_name: note.player_name,
      team: note.team_code,
      note_type: note.note_type,
      note_text: note.note_text,
      source_name: note.source_name,
      data_type: note.data_type || 'DEMO'
    }))
  };
}

function formatPitchReport(matchId, pitchReport) {
  return {
    match_id: matchId,
    pitch_report: pitchReport ? {
      pitch_summary: pitchReport.pitch_summary,
      batting_friendly: pitchReport.batting_friendly,
      pace_friendly: pitchReport.pace_friendly,
      spin_friendly: pitchReport.spin_friendly,
      dew_factor: pitchReport.dew_factor,
      expected_first_innings_score: pitchReport.expected_first_innings_score,
      source_name: pitchReport.source_name,
      data_type: pitchReport.data_type || 'DEMO'
    } : null
  };
}

async function getMatchSquads(matchId) {
  const match = await matchService.getMatchById(matchId);
  if (!match) return null;
  const players = await matchService.getSquads(matchId);
  return formatMatchSquads(match, players);
}

async function getPlayerStats(matchId) {
  const players = await playerService.getPlayerStats(matchId);
  return formatPlayerStats(matchId, players);
}

async function searchForm(matchId) {
  const notes = await scoutingService.getScoutingNotes(matchId);
  return formatSearchForm(matchId, notes);
}

async function getPitchReport(matchId) {
  const report = await pitchService.getPitchReport(matchId);
  return formatPitchReport(matchId, report);
}

module.exports = {
  getMatchSquads,
  getPlayerStats,
  searchForm,
  getPitchReport,
  formatMatchSquads,
  formatPlayerStats,
  formatSearchForm,
  formatPitchReport
};
