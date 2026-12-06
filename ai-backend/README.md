# Dream11 Genie - Python AI Backend

This is the independent Python 3.13 FastAPI AI service.

## Responsibilities

- FastAPI application and Swagger documentation
- Pydantic request/response foundations
- Four structured cricket-data tools
- LangChain and LangGraph conversational assistant
- No MySQL access in Phase 2

## Setup

From the project root:

```powershell
python --version
python -m venv ai-backend\.venv
ai-backend\.venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r ai-backend\requirements.txt
Copy-Item ai-backend\.env.example ai-backend\.env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

## Run

```powershell
cd ai-backend
uvicorn app.main:app --reload --port 8000
```

- Health: `http://localhost:8000/api/v1/health`
- Swagger: `http://localhost:8000/docs`

## Phase 2 tool endpoints

- `POST /api/v1/tools/match-squads`
- `POST /api/v1/tools/player-stats`
- `POST /api/v1/tools/search-form`
- `POST /api/v1/tools/pitch-report`
- `POST /api/v1/ai/chat`

These endpoints receive structured JSON from Node.js. They do not connect to MySQL.

## Conversational assistant

The chat endpoint uses LangGraph to choose from the four match evidence tools and supports
Groq, Gemini, or local Ollama. Groq is selected by default (`openai/gpt-oss-20b`); Gemini
defaults to `gemini-3.5-flash`; Ollama defaults to `qwen2.5:3b`.

For local development, copy `.env.example` to `.env`. Set `AI_PROVIDER` to `groq`
or `gemini`, then supply the corresponding API key. Model settings are optional:

```powershell
$env:AI_PROVIDER = "groq"
$env:GROQ_MODEL = "openai/gpt-oss-20b"
$env:GROQ_API_KEY = "<your-groq-key>"
```

For Gemini, set `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, and optionally
`GEMINI_MODEL` (defaults to `gemini-3.5-flash`). Groq remains the default when
`AI_PROVIDER` is omitted. Restart the Python service after changing settings.

```powershell
$env:AI_PROVIDER = "gemini"
$env:GEMINI_MODEL = "gemini-3.5-flash"
$env:GEMINI_API_KEY = "<your-gemini-key>"
```

For local Ollama, install Ollama, download the model with `ollama pull qwen2.5:3b`,
and ensure its local service is running. Then set `AI_PROVIDER=ollama` in
`ai-backend\.env`. The default URL is `http://localhost:11434`; change it with
`OLLAMA_BASE_URL` if needed. `OLLAMA_MODEL` can select a different locally installed model.

```powershell
ollama pull qwen2.5:3b
$env:AI_PROVIDER = "ollama"
$env:OLLAMA_MODEL = "qwen2.5:3b"
$env:OLLAMA_BASE_URL = "http://localhost:11434"
```

Conversation history is sent by the client on each request; the Python service does not store
conversation state.

When asked for a provisional fantasy XI, the chat assistant uses the existing squad and
player-stat evidence tools and composes its answer from those results. It is instructed to
use only returned players, follow the suggested role/team composition bounds, and explain
that fantasy credits are missing and credit-limit validity has not been checked. DEMO data
is illustrative, not verified match information.

The Python terminal logs the names of evidence tools when they are actually called. It does
not log prompts, API keys, or the tool data.

## Test

```powershell
cd ai-backend
pytest -q
```
