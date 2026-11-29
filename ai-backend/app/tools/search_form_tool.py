from app.api.schemas.tool_schemas import SearchFormData, SearchFormRequest


def search_form(request: SearchFormRequest) -> SearchFormData:
    return SearchFormData(
        match_id=request.match_id,
        total_notes=len(request.scouting_notes),
        scouting_notes=request.scouting_notes,
    )
