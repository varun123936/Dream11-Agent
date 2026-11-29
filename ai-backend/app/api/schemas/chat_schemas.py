from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.api.schemas.tool_schemas import (
    MatchInfo,
    PitchReportInput,
    PlayerStatsInput,
    ScoutingNoteInput,
    SquadPlayerInput,
)


class ChatHistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=3000)


class ChatContext(BaseModel):
    match: MatchInfo
    squads: list[SquadPlayerInput] = Field(max_length=30)
    player_stats: list[PlayerStatsInput] = Field(max_length=30)
    scouting_notes: list[ScoutingNoteInput] = Field(max_length=100)
    pitch_report: PitchReportInput | None = None


class ChatRequest(BaseModel):
    match_id: int = Field(gt=0)
    conversation_id: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=1000)
    history: list[ChatHistoryMessage] = Field(default_factory=list, max_length=12)
    context: ChatContext

    @model_validator(mode="after")
    def context_must_match_request(self) -> "ChatRequest":
        if self.context.match.match_id != self.match_id:
            raise ValueError("Context match_id must match request match_id")
        return self


class ChatResponseData(BaseModel):
    conversation_id: str
    answer: str
    tools_used: list[str]
    data_types: list[str]
