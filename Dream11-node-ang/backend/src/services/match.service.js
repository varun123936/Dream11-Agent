const db = require('../config/db');

async function getMatches() {
  const [rows] = await db.query(`
    SELECT m.match_id, m.match_name, m.season, m.match_type,
           DATE_FORMAT(m.match_date, '%Y-%m-%d') AS match_date,
           m.venue, m.status,
           t1.team_code AS team1_code, t1.team_name AS team1_name,
           t2.team_code AS team2_code, t2.team_name AS team2_name
    FROM matches m
    JOIN teams t1 ON t1.team_id = m.team1_id
    JOIN teams t2 ON t2.team_id = m.team2_id
    ORDER BY m.match_id`);
  return rows;
}

async function getMatchById(matchId) {
  const [rows] = await db.query(`
    SELECT m.match_id, m.match_name, m.season, m.match_type,
           DATE_FORMAT(m.match_date, '%Y-%m-%d') AS match_date,
           m.venue, m.status,
           t1.team_code AS team1_code, t1.team_name AS team1_name,
           t2.team_code AS team2_code, t2.team_name AS team2_name
    FROM matches m
    JOIN teams t1 ON t1.team_id = m.team1_id
    JOIN teams t2 ON t2.team_id = m.team2_id
    WHERE m.match_id = ?`, [matchId]);
  return rows[0] || null;
}

async function getSquads(matchId) {
  const [rows] = await db.query(`
    SELECT ms.match_squad_id, ms.selection_type, ms.is_wicketkeeper,
           ms.availability_status, ms.fantasy_credits,
           t.team_id, t.team_code, t.team_name,
           p.player_id, p.player_name, p.primary_role, p.batting_style, p.bowling_style
    FROM match_squad ms
    JOIN teams t ON t.team_id = ms.team_id
    JOIN players p ON p.player_id = ms.player_id
    WHERE ms.match_id = ?
    ORDER BY t.team_code, ms.selection_type DESC, p.player_name`, [matchId]);
  return rows;
}

module.exports = { getMatches, getMatchById, getSquads };
