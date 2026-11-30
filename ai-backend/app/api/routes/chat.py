from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.api.schemas.chat_schemas import ChatResponseData
from app.api.schemas.common import SuccessResponse
from app.api.schemas.chat_schemas import ChatRequest
from app.services.chat_service import (
    ChatConfigurationError,
    ChatProviderError,
    answer_chat,
)


router = APIRouter(prefix="/ai", tags=["AI assistant"])


def _error_response(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={
            "success": False,
            "data": None,
            "error": {"code": code, "message": message},
        },
    )


@router.post("/chat", response_model=SuccessResponse[ChatResponseData])
async def chat(request: ChatRequest) -> JSONResponse | dict:
    try:
        data = await answer_chat(request)
    except ChatConfigurationError:
        return _error_response(
            503,
            "LLM_NOT_CONFIGURED",
            "The chat model is not configured. Set the API key for the selected cloud provider, or verify your local Ollama settings.",
        )
    except ChatProviderError:
        return _error_response(
            502,
            "LLM_PROVIDER_ERROR",
            "The chat provider request failed. Check the provider configuration and try again.",
        )

    return {
        "success": True,
        "data": data,
        "message": "Chat response generated successfully",
    }
