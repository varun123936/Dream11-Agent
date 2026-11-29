from app.api.schemas.tool_schemas import (
    PlayerStatisticsOutput,
    PlayerStatsData,
    PlayerStatsOutput,
    PlayerStatsRequest,
)


def get_player_stats(request: PlayerStatsRequest) -> PlayerStatsData:
    players = [
        PlayerStatsOutput(
            player_id=player.player_id,
            player_name=player.player_name,
            team=player.team,
            role=player.role,
            statistics=PlayerStatisticsOutput(
                matches_played=player.matches_played,
                runs_scored=player.runs_scored,
                batting_average=player.batting_average,
                strike_rate=player.strike_rate,
                wickets_taken=player.wickets_taken,
                bowling_average=player.bowling_average,
                economy_rate=player.economy_rate,
                recent_fantasy_points=player.recent_fantasy_points,
                data_type=player.data_type,
            ),
        )
        for player in request.players
    ]

    return PlayerStatsData(match_id=request.match_id, players=players)
