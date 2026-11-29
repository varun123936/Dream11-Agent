from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_match_squads_route() -> None:
    response = client.post("/api/v1/tools/match-squads", json={
        "match": {
            "match_id": 1,
            "team1": "RCB",
            "team2": "GT",
            "venue": "Narendra Modi Stadium",
            "match_date": "2026-05-31",
        },
        "players": [{
            "player_id": 1,
            "player_name": "Virat Kohli",
            "team": "RCB",
            "role": "BATTER",
            "selection_type": "STARTING_XI",
            "is_wicketkeeper": False,
            "availability_status": "AVAILABLE",
        }],
    })
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["total_players"] == 1


def test_player_stats_route_preserves_nulls() -> None:
    response = client.post("/api/v1/tools/player-stats", json={
        "match_id": 1,
        "players": [{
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
            "recent_fantasy_points": [78, 65],
            "data_type": "DEMO",
        }],
    })
    assert response.status_code == 200
    statistics = response.json()["data"]["players"][0]["statistics"]
    assert statistics["bowling_average"] is None
    assert statistics["economy_rate"] is None


def test_search_form_route() -> None:
    response = client.post("/api/v1/tools/search-form", json={
        "match_id": 1,
        "scouting_notes": [{
            "note_id": 1,
            "player_id": None,
            "player_name": None,
            "team": None,
            "note_type": "GENERAL",
            "note_text": "Demo match-level observation.",
            "source_name": "Dream11 Genie Demo Dataset",
            "data_type": "DEMO",
        }],
    })
    assert response.status_code == 200
    assert response.json()["data"]["total_notes"] == 1


def test_pitch_report_route() -> None:
    response = client.post("/api/v1/tools/pitch-report", json={
        "match_id": 1,
        "pitch_report": {
            "pitch_summary": "Demo pitch report.",
            "batting_friendly": "HIGH",
            "pace_friendly": "MEDIUM",
            "spin_friendly": "MEDIUM",
            "dew_factor": "MEDIUM",
            "expected_first_innings_score": "170-190",
            "source_name": "Dream11 Genie Demo Dataset",
            "data_type": "DEMO",
        },
    })
    assert response.status_code == 200
    assert response.json()["data"]["pitch_report"]["data_type"] == "DEMO"


def test_invalid_request_returns_consistent_validation_error() -> None:
    response = client.post("/api/v1/tools/player-stats", json={
        "match_id": 0,
        "players": [],
    })
    assert response.status_code == 422
    payload = response.json()
    assert payload["success"] is False
    assert payload["data"] is None
    assert payload["error"]["code"] == "VALIDATION_ERROR"
