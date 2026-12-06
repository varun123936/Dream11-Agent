import httpx
import pytest
from fastapi.testclient import TestClient
from groq import APIStatusError
from httpx import ConnectError
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage
from langchain_google_genai.chat_models import ChatGoogleGenerativeAIError

from app.api.schemas.chat_schemas import ChatRequest
from app.main import app
from app.services import chat_service
from app.services.chat_service import answer_chat


client = TestClient(app)


def build_request() -> ChatRequest:
    return ChatRequest.model_validate({
        "match_id": 1,
        "conversation_id": "test-conversation",
        "message": "Compare the available stats for Virat Kohli.",
        "history": [],
        "context": {
            "match": {
                "match_id": 1,
                "team1": "RCB",
                "team2": "GT",
                "venue": "Narendra Modi Stadium, Ahmedabad",
                "match_date": "2026-05-31",
            },
            "squads": [{
                "player_id": 1,
                "player_name": "Virat Kohli",
                "team": "RCB",
                "role": "BATTER",
                "selection_type": "STARTING_XI",
                "is_wicketkeeper": False,
                "availability_status": "AVAILABLE",
            }],
            "player_stats": [{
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
            }],
            "scouting_notes": [],
            "pitch_report": None,
        },
    })


class FakeBoundModel:
    async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
        if isinstance(messages[-1], HumanMessage):
            return AIMessage(
                content="",
                tool_calls=[{
                    "name": "get_player_stats",
                    "args": {},
                    "id": "test-tool-call",
                    "type": "tool_call",
                }],
            )
        return AIMessage(content="The supplied demo data lists 520 runs and a 65.0 average.")


class FakeChatModel:
    def bind_tools(self, tools: list[object]) -> FakeBoundModel:
        assert {
            getattr(tool, "name", "")
            for tool in tools
        } == {
            "get_match_squads",
            "get_player_stats",
            "search_form",
            "get_pitch_report",
        }
        return FakeBoundModel()


@pytest.mark.asyncio
async def test_chat_agent_calls_stats_tool_and_returns_evidence_metadata(caplog) -> None:
    with caplog.at_level("INFO", logger=chat_service.__name__):
        result = await answer_chat(build_request(), model=FakeChatModel())

    assert result.conversation_id == "test-conversation"
    assert result.tools_used == ["get_player_stats"]
    assert result.data_types == ["DEMO"]
    assert "520 runs" in result.answer
    assert "LLM requested tool(s): get_player_stats" in caplog.text


class ToolUseFailureModel:
    def bind_tools(self, tools: list[object]) -> "ToolUseFailureModel":
        assert len(tools) == 4
        return self

    async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
        evidence_messages = [
            message.content
            for message in messages
            if isinstance(message, HumanMessage)
            and isinstance(message.content, str)
            and "existing evidence tools have already been run" in message.content
        ]
        if not evidence_messages:
            response = httpx.Response(
                400,
                json={"error": {"code": "tool_use_failed"}},
                request=httpx.Request("POST", "https://api.groq.com"),
            )
            raise APIStatusError(
                "Groq could not parse the generated tool call",
                response=response,
                body={"error": {"code": "tool_use_failed"}},
            )

        evidence_text = evidence_messages[0]
        assert all(name in evidence_text for name in {
            "get_match_squads",
            "get_player_stats",
            "search_form",
            "get_pitch_report",
        })
        assert "Virat Kohli" in evidence_text
        return AIMessage(content="The answer is based on the supplied match evidence.")


@pytest.mark.asyncio
async def test_chat_reuses_existing_tools_when_groq_tool_call_fails() -> None:
    result = await answer_chat(build_request(), model=ToolUseFailureModel())

    assert result.answer == "The answer is based on the supplied match evidence."
    assert set(result.tools_used) == {
        "get_match_squads",
        "get_player_stats",
        "search_form",
        "get_pitch_report",
    }


def test_chat_endpoint_returns_safe_error_when_key_missing(monkeypatch) -> None:
    monkeypatch.setattr(chat_service, "AI_PROVIDER", "groq")
    monkeypatch.setattr(chat_service, "GROQ_API_KEY", "")
    response = client.post("/api/v1/ai/chat", json=build_request().model_dump(mode="json"))

    assert response.status_code == 503
    assert response.json()["error"]["code"] == "LLM_NOT_CONFIGURED"
    assert "GROQ_API_KEY" not in str(response.json())


def test_create_chat_model_uses_selected_gemini_configuration(monkeypatch) -> None:
    captured: dict[str, object] = {}
    expected_model = object()

    def fake_gemini_model(**kwargs: object) -> object:
        captured.update(kwargs)
        return expected_model

    monkeypatch.setattr(chat_service, "AI_PROVIDER", "gemini")
    monkeypatch.setattr(chat_service, "GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(chat_service, "GEMINI_MODEL", "gemini-test-model")
    monkeypatch.setattr(chat_service, "ChatGoogleGenerativeAI", fake_gemini_model)

    assert chat_service.create_chat_model() is expected_model
    assert captured == {
        "model": "gemini-test-model",
        "google_api_key": "test-key",
        "temperature": 0.1,
        "timeout": 30,
        "max_retries": 2,
    }


def test_create_chat_model_uses_selected_groq_configuration(monkeypatch) -> None:
    captured: dict[str, object] = {}
    expected_model = object()

    def fake_groq_model(**kwargs: object) -> object:
        captured.update(kwargs)
        return expected_model

    monkeypatch.setattr(chat_service, "AI_PROVIDER", "groq")
    monkeypatch.setattr(chat_service, "GROQ_API_KEY", "test-key")
    monkeypatch.setattr(chat_service, "GROQ_MODEL", "groq-test-model")
    monkeypatch.setattr(chat_service, "ChatGroq", fake_groq_model)

    assert chat_service.create_chat_model() is expected_model
    assert captured == {
        "model": "groq-test-model",
        "api_key": "test-key",
        "temperature": 0.1,
        "timeout": 30,
        "max_retries": 2,
    }


def test_create_chat_model_uses_selected_ollama_configuration(monkeypatch) -> None:
    captured: dict[str, object] = {}
    expected_model = object()

    def fake_ollama_model(**kwargs: object) -> object:
        captured.update(kwargs)
        return expected_model

    monkeypatch.setattr(chat_service, "AI_PROVIDER", "ollama")
    monkeypatch.setattr(chat_service, "OLLAMA_BASE_URL", "http://ollama.local:11434")
    monkeypatch.setattr(chat_service, "OLLAMA_MODEL", "qwen-test")
    monkeypatch.setattr(chat_service, "ChatOllama", fake_ollama_model)

    assert chat_service.create_chat_model() is expected_model
    assert captured == {
        "model": "qwen-test",
        "base_url": "http://ollama.local:11434",
        "temperature": 0.1,
        "client_kwargs": {"timeout": 30},
        "async_client_kwargs": {"timeout": 30},
    }


def test_create_chat_model_rejects_an_unsupported_provider(monkeypatch) -> None:
    monkeypatch.setattr(chat_service, "AI_PROVIDER", "unsupported")

    with pytest.raises(chat_service.ChatConfigurationError, match="ollama"):
        chat_service.create_chat_model()


def test_chat_endpoint_maps_gemini_provider_errors_safely(monkeypatch) -> None:
    class FailingGeminiModel:
        def bind_tools(self, tools: list[object]) -> "FailingGeminiModel":
            assert len(tools) == 4
            return self

        async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
            assert messages
            raise ChatGoogleGenerativeAIError("simulated provider failure")

    monkeypatch.setattr(chat_service, "AI_PROVIDER", "gemini")
    monkeypatch.setattr(chat_service, "create_chat_model", FailingGeminiModel)
    response = client.post("/api/v1/ai/chat", json=build_request().model_dump(mode="json"))

    assert response.status_code == 502
    assert response.json()["error"]["code"] == "LLM_PROVIDER_ERROR"
    assert "simulated provider failure" not in str(response.json())


def test_chat_endpoint_maps_ollama_connection_errors_safely(monkeypatch) -> None:
    class FailingOllamaModel:
        def bind_tools(self, tools: list[object]) -> "FailingOllamaModel":
            assert len(tools) == 4
            return self

        async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
            assert messages
            raise ConnectError(
                "simulated local Ollama connection failure",
                request=httpx.Request("POST", "http://localhost:11434/api/chat"),
            )

    monkeypatch.setattr(chat_service, "AI_PROVIDER", "ollama")
    monkeypatch.setattr(chat_service, "create_chat_model", FailingOllamaModel)
    response = client.post("/api/v1/ai/chat", json=build_request().model_dump(mode="json"))

    assert response.status_code == 502
    assert response.json()["error"]["code"] == "LLM_PROVIDER_ERROR"
    assert "simulated local Ollama connection failure" not in str(response.json())


def test_chat_tool_logs_its_name(caplog) -> None:
    tools = chat_service.build_chat_tools(build_request())
    stats_tool = next(item for item in tools if item.name == "get_player_stats")

    with caplog.at_level("INFO", logger=chat_service.__name__):
        stats_tool.invoke({})

    assert "Executing AI tool: get_player_stats" in caplog.text


def test_chat_endpoint_validates_context_match_id() -> None:
    payload = build_request().model_dump(mode="json")
    payload["context"]["match"]["match_id"] = 2
    response = client.post("/api/v1/ai/chat", json=payload)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
