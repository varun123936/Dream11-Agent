from fastapi import APIRouter

from app.api.schemas.tool_schemas import (
    MatchSquadData,
    MatchSquadRequest,
    PitchReportData,
    PitchReportRequest,
    PlayerStatsData,
    PlayerStatsRequest,
    SearchFormData,
    SearchFormRequest,
)
from app.tools.match_squad_tool import get_match_squads
from app.tools.pitch_report_tool import get_pitch_report
from app.tools.player_stats_tool import get_player_stats
from app.tools.search_form_tool import search_form


router = APIRouter(prefix="/tools", tags=["tools"])


@router.post("/match-squads")
async def process_match_squads(request: MatchSquadRequest) -> dict:
    data: MatchSquadData = get_match_squads(request)
    return {"success": True, "data": data, "message": "Match squads processed successfully"}


@router.post("/player-stats")
async def process_player_stats(request: PlayerStatsRequest) -> dict:
    data: PlayerStatsData = get_player_stats(request)
    return {"success": True, "data": data, "message": "Player statistics processed successfully"}


@router.post("/search-form")
async def process_search_form(request: SearchFormRequest) -> dict:
    data: SearchFormData = search_form(request)
    return {"success": True, "data": data, "message": "Scouting information processed successfully"}


@router.post("/pitch-report")
async def process_pitch_report(request: PitchReportRequest) -> dict:
    data: PitchReportData = get_pitch_report(request)
    return {"success": True, "data": data, "message": "Pitch report processed successfully"}
