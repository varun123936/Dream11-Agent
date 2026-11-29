const test = require('node:test');
const assert = require('node:assert/strict');
const {
  formatMatchSquads,
  formatPlayerStats,
  formatSearchForm,
  formatPitchReport
} = require('../src/tools/cricket-tools');

test('match squads preserve team order and group players', () => {
  const result = formatMatchSquads(
    { match_id: 1, team1_code: 'RCB', team2_code: 'GT' },
    [{
      player_id: 1,
      player_name: 'Virat Kohli',
      team_code: 'RCB',
      primary_role: 'BATTER',
      selection_type: 'STARTING_XI',
      is_wicketkeeper: 0,
      availability_status: 'AVAILABLE'
    }]
  );

  assert.equal(result.total_players, 1);
  assert.deepEqual(result.teams.map(team => team.team), ['RCB', 'GT']);
  assert.equal(result.teams[0].players[0].player_name, 'Virat Kohli');
  assert.equal(result.teams[0].players[0].is_wicketkeeper, false);
});

test('player statistics preserve null values and DEMO provenance', () => {
  const result = formatPlayerStats(1, [{
    player_id: 1,
    player_name: 'Virat Kohli',
    team_code: 'RCB',
    primary_role: 'BATTER',
    matches_played: 10,
    runs_scored: 520,
    batting_average: '65.00',
    strike_rate: '145.00',
    wickets_taken: 0,
    bowling_average: null,
    economy_rate: null,
    recent_fantasy_points: [78, 65],
    data_type: 'DEMO'
  }]);

  assert.equal(result.players[0].statistics.batting_average, 65);
  assert.equal(result.players[0].statistics.bowling_average, null);
  assert.equal(result.players[0].statistics.data_type, 'DEMO');
});

test('search form retains match-level notes and DEMO provenance', () => {
  const result = formatSearchForm(1, [{
    note_id: 1,
    player_id: null,
    player_name: null,
    team_code: null,
    note_type: 'GENERAL',
    note_text: 'Demo match note',
    source_name: 'Dream11 Genie Demo Dataset',
    data_type: 'DEMO'
  }]);

  assert.equal(result.total_notes, 1);
  assert.equal(result.scouting_notes[0].player_id, null);
  assert.equal(result.scouting_notes[0].data_type, 'DEMO');
});

test('pitch report preserves DEMO metadata and missing-report state', () => {
  const report = {
    pitch_summary: 'Demo pitch report.',
    batting_friendly: 'HIGH',
    pace_friendly: 'MEDIUM',
    spin_friendly: 'MEDIUM',
    dew_factor: 'MEDIUM',
    expected_first_innings_score: '170-190',
    source_name: 'Dream11 Genie Demo Dataset',
    data_type: 'DEMO'
  };

  assert.equal(formatPitchReport(1, report).pitch_report.data_type, 'DEMO');
  assert.equal(formatPitchReport(1, null).pitch_report, null);
});
