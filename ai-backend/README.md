# Dream11 Genie - Python AI Backend

This is the independent Python 3.13 FastAPI foundation for Phase 2.

## Responsibilities

- FastAPI application and Swagger documentation
- Pydantic request/response foundations
- Four future structured cricket-data tools
- Future LangChain/LangGraph integration point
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

The chat endpoint uses LangGraph to choose from the four match evidence tools and Groq's
`openai/gpt-oss-20b` model by default. Change the model with `GROQ_MODEL` if desired.
The API key is read from `GROQ_API_KEY`; do not commit it or put it in source code.

For local development, create `ai-backend\.env` from `.env.example` and fill in a freshly
rotated Groq key, or set the variables in the same PowerShell session before starting Uvicorn:

```powershell
$env:GROQ_MODEL = "openai/gpt-oss-20b"
$env:GROQ_API_KEY = "<your-fresh-groq-key>"
```

Conversation history is sent by the client on each request; the Python service does not store
conversation state.

When asked for a provisional fantasy XI, the chat assistant uses the existing squad and
player-stat evidence tools and composes its answer from those results. It is instructed to
use only returned players, follow the suggested role/team composition bounds, and explain
that fantasy credits are missing and credit-limit validity has not been checked. DEMO data
is illustrative, not verified match information.

## Test

```powershell
cd ai-backend
pytest -q
```
