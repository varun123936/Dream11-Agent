const db = require('../config/db');

async function getPlayerStats(matchId) {
  const [rows] = await db.query(`
    SELECT ps.stat_id, ps.matches_played, ps.runs_scored, ps.batting_average,
           ps.strike_rate, ps.wickets_taken, ps.bowling_average,
           ps.economy_rate, ps.recent_fantasy_points, ps.data_type,
           p.player_id, p.player_name, p.primary_role,
           t.team_id, t.team_code, t.team_name
    FROM player_match_stats ps
    JOIN players p ON p.player_id = ps.player_id
    JOIN match_squad ms ON ms.match_id = ps.match_id AND ms.player_id = ps.player_id
    JOIN teams t ON t.team_id = ms.team_id
    WHERE ps.match_id = ?
    ORDER BY t.team_code, p.player_name`, [matchId]);

  return rows.map(row => ({
    ...row,
    recent_fantasy_points: typeof row.recent_fantasy_points === 'string'
      ? JSON.parse(row.recent_fantasy_points)
      : row.recent_fantasy_points
  }));
}

module.exports = { getPlayerStats };
