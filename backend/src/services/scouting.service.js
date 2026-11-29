const db = require('../config/db');

async function getScoutingNotes(matchId) {
  const [rows] = await db.query(`
    SELECT sn.note_id, sn.note_type, sn.note_text, sn.source_name, sn.data_type, sn.created_at,
           p.player_id, p.player_name, p.primary_role,
           t.team_id, t.team_code, t.team_name
    FROM scouting_notes sn
    LEFT JOIN players p ON p.player_id = sn.player_id
    LEFT JOIN match_squad ms ON ms.match_id = sn.match_id AND ms.player_id = sn.player_id
    LEFT JOIN teams t ON t.team_id = ms.team_id
    WHERE sn.match_id = ?
    ORDER BY sn.note_type, p.player_name`, [matchId]);
  return rows;
}

module.exports = { getScoutingNotes };
