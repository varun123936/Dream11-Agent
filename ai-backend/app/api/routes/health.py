from fastapi import APIRouter

from app.config.settings import get_settings


router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
async def health_check() -> dict:
    settings = get_settings()
    return {
        "success": True,
        "data": {
            "status": "healthy",
            "service": settings.app_name,
            "version": settings.app_version,
        },
        "message": "Python AI backend is healthy",
    }
