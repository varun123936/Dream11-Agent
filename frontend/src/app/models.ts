export interface Match {
  match_id: number;
  match_name: string;
  season: number;
  match_type: string;
  match_date: string;
  venue: string;
  status: string;
  team1_code: string;
  team1_name: string;
  team2_code: string;
  team2_name: string;
}

export interface SquadPlayer {
  match_squad_id: number;
  team_id: number;
  team_code: string;
  team_name: string;
  player_id: number;
  player_name: string;
  primary_role: string;
  selection_type: 'STARTING_XI' | 'IMPACT_SUB';
  is_wicketkeeper: boolean | number;
  availability_status: string;
}

export interface PlayerStat {
  stat_id: number;
  team_code: string;
  team_name: string;
  player_name: string;
  primary_role: string;
  matches_played: number;
  runs_scored: number;
  batting_average: number;
  strike_rate: number;
  wickets_taken: number;
  bowling_average: number | null;
  economy_rate: number | null;
  recent_fantasy_points: number[];
  data_type: string;
}

export interface ScoutingNote {
  note_id: number;
  player_name: string;
  team_code: string;
  team_name: string;
  note_type: string;
  note_text: string;
  source_name: string;
  data_type: string;
}

export interface PitchReport {
  pitch_summary: string;
  batting_friendly: string;
  pace_friendly: string;
  spin_friendly: string;
  dew_factor: string;
  expected_first_innings_score: string;
  source_name: string;
  data_type: string;
}

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatRequest {
  match_id: number;
  conversation_id: string;
  message: string;
  history: ChatHistoryMessage[];
}

export interface ChatReply {
  conversation_id: string;
  answer: string;
  tools_used: string[];
  data_types: string[];
}

export interface ChatDisplayMessage extends ChatHistoryMessage {
  tools_used?: string[];
  data_types?: string[];
}
