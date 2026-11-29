from app.api.schemas.tool_schemas import PitchReportData, PitchReportRequest


def get_pitch_report(request: PitchReportRequest) -> PitchReportData:
    return PitchReportData(
        match_id=request.match_id,
        pitch_report=request.pitch_report,
    )
