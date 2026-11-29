from collections.abc import Callable
from typing import Any

from app.tools.match_squad_tool import get_match_squads
from app.tools.pitch_report_tool import get_pitch_report
from app.tools.player_stats_tool import get_player_stats
from app.tools.search_form_tool import search_form


TOOL_REGISTRY: dict[str, Callable[..., Any]] = {
    "get_match_squads": get_match_squads,
    "get_player_stats": get_player_stats,
    "search_form": search_form,
    "get_pitch_report": get_pitch_report,
}


def get_tool(name: str) -> Callable[..., Any]:
    try:
        return TOOL_REGISTRY[name]
    except KeyError as exc:
        raise ValueError(f"Unknown tool: {name}") from exc
