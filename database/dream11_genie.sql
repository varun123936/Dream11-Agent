CREATE DATABASE IF NOT EXISTS dream11_genie;
USE dream11_genie;

DROP TABLE IF EXISTS pitch_reports;
DROP TABLE IF EXISTS scouting_notes;
DROP TABLE IF EXISTS player_match_stats;
DROP TABLE IF EXISTS match_squad;
DROP TABLE IF EXISTS players;
DROP TABLE IF EXISTS matches;
DROP TABLE IF EXISTS teams;

CREATE TABLE teams (
  team_id INT AUTO_INCREMENT PRIMARY KEY,
  team_code VARCHAR(10) NOT NULL UNIQUE,
  team_name VARCHAR(100) NOT NULL
);

CREATE TABLE matches (
  match_id INT AUTO_INCREMENT PRIMARY KEY,
  match_name VARCHAR(150) NOT NULL,
  season INT NOT NULL,
  match_type VARCHAR(30),
  match_date DATE,
  venue VARCHAR(150),
  team1_id INT NOT NULL,
  team2_id INT NOT NULL,
  status VARCHAR(30) DEFAULT 'SCHEDULED',
  FOREIGN KEY (team1_id) REFERENCES teams(team_id),
  FOREIGN KEY (team2_id) REFERENCES teams(team_id)
);

CREATE TABLE players (
  player_id INT AUTO_INCREMENT PRIMARY KEY,
  player_name VARCHAR(100) NOT NULL UNIQUE,
  primary_role VARCHAR(30) NOT NULL,
  batting_style VARCHAR(50),
  bowling_style VARCHAR(80)
);

CREATE TABLE match_squad (
  match_squad_id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  team_id INT NOT NULL,
  player_id INT NOT NULL,
  selection_type ENUM('STARTING_XI','IMPACT_SUB','SQUAD') DEFAULT 'SQUAD',
  is_wicketkeeper BOOLEAN DEFAULT FALSE,
  fantasy_credits DECIMAL(4,1),
  availability_status VARCHAR(30) DEFAULT 'AVAILABLE',
  FOREIGN KEY (match_id) REFERENCES matches(match_id),
  FOREIGN KEY (team_id) REFERENCES teams(team_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  UNIQUE KEY unique_match_player (match_id, player_id)
);

CREATE TABLE player_match_stats (
  stat_id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  player_id INT NOT NULL,
  matches_played INT,
  runs_scored INT,
  batting_average DECIMAL(6,2),
  strike_rate DECIMAL(6,2),
  wickets_taken INT,
  bowling_average DECIMAL(6,2),
  economy_rate DECIMAL(6,2),
  recent_fantasy_points JSON,
  data_type VARCHAR(30) DEFAULT 'DEMO',
  FOREIGN KEY (match_id) REFERENCES matches(match_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  UNIQUE KEY unique_player_stat (match_id, player_id)
);

CREATE TABLE scouting_notes (
  note_id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL,
  player_id INT NULL,
  note_type VARCHAR(40),
  note_text TEXT NOT NULL,
  source_name VARCHAR(150),
  data_type VARCHAR(30) DEFAULT 'DEMO',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (match_id) REFERENCES matches(match_id),
  FOREIGN KEY (player_id) REFERENCES players(player_id)
);

CREATE TABLE pitch_reports (
  pitch_report_id INT AUTO_INCREMENT PRIMARY KEY,
  match_id INT NOT NULL UNIQUE,
  pitch_summary TEXT,
  batting_friendly VARCHAR(30),
  pace_friendly VARCHAR(30),
  spin_friendly VARCHAR(30),
  dew_factor VARCHAR(30),
  expected_first_innings_score VARCHAR(50),
  source_name VARCHAR(150),
  data_type VARCHAR(30) DEFAULT 'DEMO',
  FOREIGN KEY (match_id) REFERENCES matches(match_id)
);

INSERT INTO teams (team_code, team_name) VALUES
('RCB','Royal Challengers Bengaluru'),
('GT','Gujarat Titans');

INSERT INTO matches (match_name,season,match_type,match_date,venue,team1_id,team2_id,status)
SELECT 'RCB vs GT - IPL 2026 Final',2026,'FINAL','2026-05-31',
       'Narendra Modi Stadium, Ahmedabad',rcb.team_id,gt.team_id,'COMPLETED'
FROM teams rcb JOIN teams gt ON rcb.team_code='RCB' AND gt.team_code='GT';

INSERT INTO players (player_name,primary_role,batting_style,bowling_style) VALUES
('Virat Kohli','BATTER','Right-hand bat',NULL),
('Devdutt Padikkal','BATTER','Left-hand bat',NULL),
('Rajat Patidar','BATTER','Right-hand bat',NULL),
('Jitesh Sharma','WICKETKEEPER','Right-hand bat',NULL),
('Tim David','ALL_ROUNDER','Right-hand bat','Right-arm off break'),
('Krunal Pandya','ALL_ROUNDER','Left-hand bat','Left-arm orthodox'),
('Romario Shepherd','ALL_ROUNDER','Right-hand bat','Right-arm fast'),
('Bhuvneshwar Kumar','BOWLER','Right-hand bat','Right-arm medium'),
('Jacob Duffy','BOWLER','Right-hand bat','Right-arm fast-medium'),
('Josh Hazlewood','BOWLER','Right-hand bat','Right-arm fast-medium'),
('Rasikh Salam Dar','BOWLER','Right-hand bat','Right-arm medium-fast'),
('Sai Sudharsan','BATTER','Left-hand bat',NULL),
('Shubman Gill','BATTER','Right-hand bat',NULL),
('Jos Buttler','WICKETKEEPER','Right-hand bat',NULL),
('Washington Sundar','ALL_ROUNDER','Left-hand bat','Right-arm off break'),
('Rahul Tewatia','ALL_ROUNDER','Left-hand bat','Left-arm leg break'),
('Nishant Sindhu','ALL_ROUNDER','Left-hand bat','Slow left-arm orthodox'),
('Jason Holder','ALL_ROUNDER','Right-hand bat','Right-arm fast-medium'),
('Rashid Khan','BOWLER','Right-hand bat','Right-arm leg break'),
('Arshad Khan','BOWLER','Left-hand bat','Left-arm medium-fast'),
('Kagiso Rabada','BOWLER','Right-hand bat','Right-arm fast'),
('Mohammed Siraj','BOWLER','Right-hand bat','Right-arm fast'),
('Venkatesh Iyer','ALL_ROUNDER','Left-hand bat','Right-arm medium'),
('Prasidh Krishna','BOWLER','Right-hand bat','Right-arm fast');

INSERT INTO match_squad (match_id,team_id,player_id,selection_type,is_wicketkeeper,fantasy_credits)
SELECT m.match_id,t.team_id,p.player_id,
       IF(p.player_name='Venkatesh Iyer','IMPACT_SUB','STARTING_XI'),
       IF(p.player_name='Jitesh Sharma',TRUE,FALSE),NULL
FROM matches m JOIN teams t ON t.team_code='RCB'
JOIN players p ON p.player_name IN
('Virat Kohli','Devdutt Padikkal','Rajat Patidar','Jitesh Sharma','Tim David','Krunal Pandya','Romario Shepherd','Bhuvneshwar Kumar','Jacob Duffy','Josh Hazlewood','Rasikh Salam Dar','Venkatesh Iyer')
WHERE m.match_name='RCB vs GT - IPL 2026 Final';

INSERT INTO match_squad (match_id,team_id,player_id,selection_type,is_wicketkeeper,fantasy_credits)
SELECT m.match_id,t.team_id,p.player_id,
       IF(p.player_name='Prasidh Krishna','IMPACT_SUB','STARTING_XI'),
       IF(p.player_name='Jos Buttler',TRUE,FALSE),NULL
FROM matches m JOIN teams t ON t.team_code='GT'
JOIN players p ON p.player_name IN
('Sai Sudharsan','Shubman Gill','Jos Buttler','Washington Sundar','Rahul Tewatia','Nishant Sindhu','Jason Holder','Rashid Khan','Arshad Khan','Kagiso Rabada','Mohammed Siraj','Prasidh Krishna')
WHERE m.match_name='RCB vs GT - IPL 2026 Final';

INSERT INTO player_match_stats (match_id,player_id,matches_played,runs_scored,batting_average,strike_rate,wickets_taken,bowling_average,economy_rate,recent_fantasy_points,data_type)
SELECT m.match_id,p.player_id,d.matches_played,d.runs_scored,d.batting_average,d.strike_rate,d.wickets_taken,d.bowling_average,d.economy_rate,d.recent_fantasy_points,'DEMO'
FROM (
SELECT 'Virat Kohli' player_name,10 matches_played,520 runs_scored,65.00 batting_average,145.00 strike_rate,0 wickets_taken,NULL bowling_average,NULL economy_rate,'[78,65,92,45,110]' recent_fantasy_points
UNION ALL SELECT 'Devdutt Padikkal',9,280,35.00,138.00,0,NULL,NULL,'[42,55,30,65,48]'
UNION ALL SELECT 'Rajat Patidar',10,390,43.33,165.00,0,NULL,NULL,'[88,45,72,96,55]'
UNION ALL SELECT 'Jitesh Sharma',10,250,31.25,175.00,0,NULL,NULL,'[55,70,35,82,60]'
UNION ALL SELECT 'Tim David',9,210,35.00,180.00,1,20.00,8.00,'[45,90,35,60,75]'
UNION ALL SELECT 'Krunal Pandya',10,140,28.00,130.00,8,22.00,7.50,'[65,48,75,55,80]'
UNION ALL SELECT 'Romario Shepherd',8,110,27.50,175.00,7,20.00,9.00,'[70,45,85,30,90]'
UNION ALL SELECT 'Bhuvneshwar Kumar',10,35,17.50,110.00,12,21.00,7.20,'[80,55,65,95,45]'
UNION ALL SELECT 'Jacob Duffy',7,15,7.50,100.00,8,24.00,8.10,'[50,70,45,80,55]'
UNION ALL SELECT 'Josh Hazlewood',8,12,6.00,90.00,13,18.00,6.80,'[90,65,85,70,100]'
UNION ALL SELECT 'Rasikh Salam Dar',8,20,10.00,115.00,9,25.00,8.50,'[45,65,75,50,80]'
UNION ALL SELECT 'Sai Sudharsan',10,480,53.33,148.00,0,NULL,NULL,'[95,65,82,110,75]'
UNION ALL SELECT 'Shubman Gill',10,450,50.00,150.00,0,NULL,NULL,'[85,90,55,105,70]'
UNION ALL SELECT 'Jos Buttler',9,360,45.00,158.00,0,NULL,NULL,'[75,100,45,90,65]'
UNION ALL SELECT 'Washington Sundar',9,130,26.00,125.00,6,25.00,7.00,'[60,75,45,80,55]'
UNION ALL SELECT 'Rahul Tewatia',9,115,28.75,160.00,2,18.00,8.00,'[55,65,80,45,70]'
UNION ALL SELECT 'Nishant Sindhu',6,85,21.25,135.00,3,30.00,7.80,'[35,50,65,45,55]'
UNION ALL SELECT 'Jason Holder',8,100,25.00,145.00,9,23.00,8.00,'[70,85,55,90,65]'
UNION ALL SELECT 'Rashid Khan',10,90,22.50,155.00,14,18.00,6.50,'[100,85,75,110,90]'
UNION ALL SELECT 'Arshad Khan',7,45,15.00,140.00,6,28.00,9.00,'[45,60,50,70,55]'
UNION ALL SELECT 'Kagiso Rabada',9,25,12.50,125.00,15,19.00,7.50,'[95,80,65,100,75]'
UNION ALL SELECT 'Mohammed Siraj',10,18,9.00,110.00,11,25.00,8.00,'[70,55,85,65,90]'
UNION ALL SELECT 'Venkatesh Iyer',8,180,30.00,145.00,2,32.00,9.00,'[55,70,45,85,60]'
UNION ALL SELECT 'Prasidh Krishna',8,10,5.00,100.00,12,22.00,8.20,'[75,90,60,85,70]'
) d
JOIN players p ON p.player_name=d.player_name
CROSS JOIN matches m
WHERE m.match_name='RCB vs GT - IPL 2026 Final';

INSERT INTO scouting_notes (match_id,player_id,note_type,note_text,source_name,data_type)
SELECT m.match_id,p.player_id,d.note_type,d.note_text,'Dream11 Genie Demo Dataset','DEMO'
FROM (
SELECT 'Virat Kohli' player_name,'FORM' note_type,'Demo observation: Consistent top-order batter with strong run-scoring potential.' note_text
UNION ALL SELECT 'Rajat Patidar','FORM','Demo observation: Aggressive middle-order batter with a high scoring rate.'
UNION ALL SELECT 'Josh Hazlewood','BOWLING','Demo observation: Fast bowler with potential to take wickets using pace and accuracy.'
UNION ALL SELECT 'Bhuvneshwar Kumar','BOWLING','Demo observation: Swing bowling can be useful during the early overs.'
UNION ALL SELECT 'Krunal Pandya','ALL_ROUNDER','Demo observation: Provides batting and left-arm spin options.'
UNION ALL SELECT 'Sai Sudharsan','FORM','Demo observation: Top-order batter with a consistent scoring profile.'
UNION ALL SELECT 'Shubman Gill','FORM','Demo observation: Important top-order batter who can build a long innings.'
UNION ALL SELECT 'Jos Buttler','FORM','Demo observation: Aggressive wicketkeeper-batter with boundary-scoring potential.'
UNION ALL SELECT 'Rashid Khan','BOWLING','Demo observation: Leg-spin bowling and lower-order batting provide all-round value.'
UNION ALL SELECT 'Kagiso Rabada','BOWLING','Demo observation: Fast bowler who can create wicket-taking opportunities.'
UNION ALL SELECT 'Jason Holder','ALL_ROUNDER','Demo observation: Offers pace bowling and lower-order batting.'
UNION ALL SELECT 'Mohammed Siraj','BOWLING','Demo observation: Fast bowler with potential to take wickets in powerplay overs.'
) d
JOIN players p ON p.player_name=d.player_name
CROSS JOIN matches m
WHERE m.match_name='RCB vs GT - IPL 2026 Final';

INSERT INTO pitch_reports (match_id,pitch_summary,batting_friendly,pace_friendly,spin_friendly,dew_factor,expected_first_innings_score,source_name,data_type)
SELECT match_id,'Demo pitch report for application testing. The surface is assumed to offer batting opportunities, with some assistance for pace and spin bowlers.',
'HIGH','MEDIUM','MEDIUM','MEDIUM','170-190','Dream11 Genie Demo Dataset','DEMO'
FROM matches WHERE match_name='RCB vs GT - IPL 2026 Final';

-- =====================================================
-- 11. VERIFICATION QUERIES
-- =====================================================

SELECT 'TEAMS' AS table_name, COUNT(*) AS total_records FROM teams
UNION ALL
SELECT 'MATCHES', COUNT(*) FROM matches
UNION ALL
SELECT 'PLAYERS', COUNT(*) FROM players
UNION ALL
SELECT 'MATCH_SQUAD', COUNT(*) FROM match_squad
UNION ALL
SELECT 'PLAYER_MATCH_STATS', COUNT(*) FROM player_match_stats
UNION ALL
SELECT 'SCOUTING_NOTES', COUNT(*) FROM scouting_notes
UNION ALL
SELECT 'PITCH_REPORTS', COUNT(*) FROM pitch_reports;

-- Check team-wise squad
SELECT
    t.team_code,
    p.player_name,
    p.primary_role,
    ms.selection_type,
    ms.is_wicketkeeper,
    ms.availability_status
FROM match_squad ms
JOIN teams t ON t.team_id = ms.team_id
JOIN players p ON p.player_id = ms.player_id
ORDER BY t.team_code, ms.selection_type, p.player_name;

-- Check player statistics
SELECT
    p.player_name,
    ps.runs_scored,
    ps.batting_average,
    ps.strike_rate,
    ps.wickets_taken,
    ps.economy_rate,
    ps.recent_fantasy_points,
    ps.data_type
FROM player_match_stats ps
JOIN players p ON p.player_id = ps.player_id;

-- Check scouting notes
SELECT
    p.player_name,
    sn.note_type,
    sn.note_text,
    sn.data_type
FROM scouting_notes sn
LEFT JOIN players p ON p.player_id = sn.player_id;

-- Check pitch report
SELECT * FROM pitch_reports;

-- =====================================================
-- END OF DATABASE SETUP
-- =====================================================
