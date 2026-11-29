from datetime import date
from typing import Literal

from pydantic import BaseModel, Field


PlayerRole = Literal["BATTER", "WICKETKEEPER", "ALL_ROUNDER", "BOWLER"]
SelectionType = Literal["STARTING_XI", "IMPACT_SUB"]
Friendliness = Literal["LOW", "MEDIUM", "HIGH"]
DataType = Literal["DEMO", "VERIFIED"]


class MatchInfo(BaseModel):
    match_id: int = Field(gt=0)
    team1: str
    team2: str
    venue: str
    match_date: date


class SquadPlayerInput(BaseModel):
    player_id: int = Field(gt=0)
    player_name: str = Field(min_length=1)
    team: str
    role: PlayerRole
    selection_type: SelectionType
    is_wicketkeeper: bool = False
    availability_status: str = "AVAILABLE"


class MatchSquadRequest(BaseModel):
    match: MatchInfo
    players: list[SquadPlayerInput]


class SquadPlayerOutput(BaseModel):
    player_id: int
    player_name: str
    role: PlayerRole
    selection_type: SelectionType
    is_wicketkeeper: bool
    availability_status: str


class TeamSquadOutput(BaseModel):
    team: str
    players: list[SquadPlayerOutput]


class MatchSquadData(BaseModel):
    match_id: int
    total_players: int
    teams: list[TeamSquadOutput]


class PlayerStatsInput(BaseModel):
    player_id: int = Field(gt=0)
    player_name: str = Field(min_length=1)
    team: str
    role: PlayerRole
    matches_played: int | None = Field(default=None, ge=0)
    runs_scored: int | None = Field(default=None, ge=0)
    batting_average: float | None = Field(default=None, ge=0)
    strike_rate: float | None = Field(default=None, ge=0)
    wickets_taken: int | None = Field(default=None, ge=0)
    bowling_average: float | None = Field(default=None, ge=0)
    economy_rate: float | None = Field(default=None, ge=0)
    recent_fantasy_points: list[float] = Field(default_factory=list)
    data_type: DataType = "DEMO"


class PlayerStatsRequest(BaseModel):
    match_id: int = Field(gt=0)
    players: list[PlayerStatsInput]


class PlayerStatisticsOutput(BaseModel):
    matches_played: int | None
    runs_scored: int | None
    batting_average: float | None
    strike_rate: float | None
    wickets_taken: int | None
    bowling_average: float | None
    economy_rate: float | None
    recent_fantasy_points: list[float]
    data_type: DataType


class PlayerStatsOutput(BaseModel):
    player_id: int
    player_name: str
    team: str
    role: PlayerRole
    statistics: PlayerStatisticsOutput


class PlayerStatsData(BaseModel):
    match_id: int
    players: list[PlayerStatsOutput]


class ScoutingNoteInput(BaseModel):
    note_id: int = Field(gt=0)
    player_id: int | None = None
    player_name: str | None = None
    team: str | None = None
    note_type: str = Field(min_length=1)
    note_text: str = Field(min_length=1)
    source_name: str
    data_type: DataType = "DEMO"


class SearchFormRequest(BaseModel):
    match_id: int = Field(gt=0)
    scouting_notes: list[ScoutingNoteInput]


class SearchFormData(BaseModel):
    match_id: int
    total_notes: int
    scouting_notes: list[ScoutingNoteInput]


class PitchReportInput(BaseModel):
    pitch_summary: str = Field(min_length=1)
    batting_friendly: Friendliness
    pace_friendly: Friendliness
    spin_friendly: Friendliness
    dew_factor: Friendliness
    expected_first_innings_score: str | float
    source_name: str
    data_type: DataType = "DEMO"


class PitchReportRequest(BaseModel):
    match_id: int = Field(gt=0)
    pitch_report: PitchReportInput


class PitchReportData(BaseModel):
    match_id: int
    pitch_report: PitchReportInput
