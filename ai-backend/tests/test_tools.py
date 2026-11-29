from datetime import date

import pytest
from pydantic import ValidationError

from app.api.schemas.tool_schemas import (
    MatchSquadRequest,
    PitchReportRequest,
    PlayerStatsRequest,
    SearchFormRequest,
)
from app.tools.match_squad_tool import get_match_squads
from app.tools.pitch_report_tool import get_pitch_report
from app.tools.player_stats_tool import get_player_stats
from app.tools.search_form_tool import search_form


def test_match_squad_tool_groups_both_teams() -> None:
    request = MatchSquadRequest(
        match={
            "match_id": 1,
            "team1": "RCB",
            "team2": "GT",
            "venue": "Narendra Modi Stadium, Ahmedabad",
            "match_date": date(2026, 5, 31),
        },
        players=[
            {
                "player_id": 1,
                "player_name": "Virat Kohli",
                "team": "RCB",
                "role": "BATTER",
                "selection_type": "STARTING_XI",
                "is_wicketkeeper": False,
                "availability_status": "AVAILABLE",
            },
        ],
    )

    result = get_match_squads(request)

    assert result.match_id == 1
    assert result.total_players == 1
    assert result.teams[0].team == "RCB"
    assert result.teams[1].team == "GT"
    assert result.teams[0].players[0].player_name == "Virat Kohli"


def test_player_stats_preserve_nulls_and_demo_metadata() -> None:
    request = PlayerStatsRequest(
        match_id=1,
        players=[
            {
                "player_id": 1,
                "player_name": "Virat Kohli",
                "team": "RCB",
                "role": "BATTER",
                "matches_played": 10,
                "runs_scored": 520,
                "batting_average": 65.0,
                "strike_rate": 145.0,
                "wickets_taken": 0,
                "bowling_average": None,
                "economy_rate": None,
                "recent_fantasy_points": [78, 65, 92],
                "data_type": "DEMO",
            }
        ],
    )

    result = get_player_stats(request)
    statistics = result.players[0].statistics

    assert statistics.bowling_average is None
    assert statistics.economy_rate is None
    assert statistics.wickets_taken == 0
    assert statistics.data_type == "DEMO"


def test_player_stats_accept_empty_player_list() -> None:
    result = get_player_stats(PlayerStatsRequest(match_id=1, players=[]))
    assert result.players == []


def test_search_form_preserves_match_level_nulls() -> None:
    request = SearchFormRequest(
        match_id=1,
        scouting_notes=[
            {
                "note_id": 1,
                "player_id": None,
                "player_name": None,
                "team": None,
                "note_type": "GENERAL",
                "note_text": "Demo match-level observation.",
                "source_name": "Dream11 Genie Demo Dataset",
                "data_type": "DEMO",
            }
        ],
    )

    result = search_form(request)

    assert result.total_notes == 1
    assert result.scouting_notes[0].player_id is None
    assert result.scouting_notes[0].data_type == "DEMO"


def test_pitch_report_preserves_demo_metadata() -> None:
    request = PitchReportRequest(
        match_id=1,
        pitch_report={
            "pitch_summary": "Demo pitch report.",
            "batting_friendly": "HIGH",
            "pace_friendly": "MEDIUM",
            "spin_friendly": "MEDIUM",
            "dew_factor": "MEDIUM",
            "expected_first_innings_score": "170-190",
            "source_name": "Dream11 Genie Demo Dataset",
            "data_type": "DEMO",
        },
    )

    result = get_pitch_report(request)

    assert result.pitch_report.batting_friendly == "HIGH"
    assert result.pitch_report.source_name == "Dream11 Genie Demo Dataset"
    assert result.pitch_report.data_type == "DEMO"


def test_invalid_match_id_is_rejected() -> None:
    with pytest.raises(ValidationError):
        PlayerStatsRequest(match_id=0, players=[])
