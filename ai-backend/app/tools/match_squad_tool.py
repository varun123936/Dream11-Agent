from app.api.schemas.tool_schemas import MatchSquadData, MatchSquadRequest, SquadPlayerOutput, TeamSquadOutput


def get_match_squads(request: MatchSquadRequest) -> MatchSquadData:
    teams: dict[str, list[SquadPlayerOutput]] = {
        request.match.team1: [],
        request.match.team2: [],
    }

    for player in request.players:
        if player.team not in teams:
            teams[player.team] = []
        teams[player.team].append(
            SquadPlayerOutput(
                player_id=player.player_id,
                player_name=player.player_name,
                role=player.role,
                selection_type=player.selection_type,
                is_wicketkeeper=player.is_wicketkeeper,
                availability_status=player.availability_status,
            )
        )

    ordered_teams = [
        TeamSquadOutput(team=team_name, players=players)
        for team_name, players in teams.items()
    ]

    return MatchSquadData(
        match_id=request.match.match_id,
        total_players=len(request.players),
        teams=ordered_teams,
    )
