const db = require('../config/db');

async function getPitchReport(matchId) {
  const [rows] = await db.query(`
    SELECT pitch_report_id, pitch_summary, batting_friendly, pace_friendly,
           spin_friendly, dew_factor, expected_first_innings_score,
           source_name, data_type
    FROM pitch_reports
    WHERE match_id = ?`, [matchId]);
  return rows[0] || null;
}

module.exports = { getPitchReport };
