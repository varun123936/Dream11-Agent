export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Match {
  match_id: number;
  match_name: string;
  season: number;
  match_type: string | null;
  match_date: string;
  venue: string | null;
  status: string;
  team1_code: string;
  team1_name: string;
  team2_code: string;
  team2_name: string;
}

export interface SquadPlayer {
  match_squad_id: number;
  selection_type: 'STARTING_XI' | 'IMPACT_SUB' | 'SQUAD';
  is_wicketkeeper: boolean | number;
  availability_status: string;
  fantasy_credits: number | string | null;
  team_id: number;
  team_code: string;
  team_name: string;
  player_id: number;
  player_name: string;
  primary_role: string;
  batting_style: string | null;
  bowling_style: string | null;
}

export interface PlayerStat {
  stat_id: number;
  matches_played: number | null;
  runs_scored: number | null;
  batting_average: number | string | null;
  strike_rate: number | string | null;
  wickets_taken: number | null;
  bowling_average: number | string | null;
  economy_rate: number | string | null;
  recent_fantasy_points: number[] | null;
  data_type: string;
  player_id: number;
  player_name: string;
  primary_role: string;
  team_id: number;
  team_code: string;
  team_name: string;
}

export interface ScoutingNote {
  note_id: number;
  note_type: string | null;
  note_text: string;
  source_name: string | null;
  data_type: string;
  player_id: number | null;
  player_name: string | null;
  primary_role: string | null;
  team_id: number | null;
  team_code: string | null;
  team_name: string | null;
}

export interface PitchReport {
  pitch_report_id: number;
  pitch_summary: string | null;
  batting_friendly: string | null;
  pace_friendly: string | null;
  spin_friendly: string | null;
  dew_factor: string | null;
  expected_first_innings_score: string | null;
  source_name: string | null;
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

export interface TeamSquad {
  code: string;
  name: string;
  players: SquadPlayer[];
}
