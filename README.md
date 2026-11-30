# Dream11 Genie - Phase 1

A beginner-friendly Angular 18 + Node.js + Express + MySQL application for the RCB vs GT IPL 2026 Final.

## Architecture

```text
Angular 18
  -> HttpClient / REST
Node.js Express API
  -> mysql2/promise connection pool
MySQL dream11_genie database
```

## Folder structure

```text
backend/
  src/
    config/db.js
    controllers/
    middleware/error.middleware.js
    routes/
    services/
    app.js
    server.js
database/dream11_genie.sql
frontend/src/app/
  api.service.ts
  models.ts
  app.component.ts/html/css
```

## Setup

1. Install MySQL 8 and start the MySQL service.
2. Create and seed the database:

```powershell
mysql -u root -p < "database/dream11_genie.sql"
```

If using MySQL Workbench, open `database/dream11_genie.sql` and execute it.

3. Update `backend/.env` with your MySQL username and password.
4. Install and start the API:

```powershell
cd backend
npm install
npm start
```

The API starts at `http://localhost:3000`.

5. Start Angular:

```powershell
cd frontend
npm install
npm start
```

Open `http://localhost:4200`.

## API endpoints

| Method | Endpoint | Response |
|---|---|---|
| GET | `/api/matches` | Matches with teams |
| GET | `/api/matches/:matchId/squads` | RCB and GT squads |
| GET | `/api/matches/:matchId/player-stats` | Demo player statistics |
| GET | `/api/matches/:matchId/scouting-notes` | Demo scouting observations |
| GET | `/api/matches/:matchId/pitch-report` | Demo Ahmedabad pitch report |

Example:

```text
GET http://localhost:3000/api/matches
GET http://localhost:3000/api/matches/1/squads
```

All successful responses use:

```json
{
  "success": true,
  "message": "Player statistics retrieved successfully",
  "data": []
}
```

Postman testing: create a GET collection for the five endpoints above. The match ID is returned by `GET /api/matches`; the backend does not hardcode it.

## Phase 2 Python integration

Python FastAPI is an independent tool-processing service. Node.js remains the MySQL owner and Angular-facing backend.

```text
Angular -> Node.js -> MySQL
                 -> Python FastAPI
                 -> Node.js -> Angular
```

Start all applications:

```powershell
cd ai-backend
.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

In a second terminal:

```powershell
cd backend
npm start
```

In a third terminal:

```powershell
cd frontend
npm start
```

Set `PYTHON_AI_BASE_URL=http://127.0.0.1:8000` in `backend/.env`. If Python is unavailable, Node.js returns HTTP 503 with `Python AI service is unavailable`.

## Phase 3 conversational assistant

The dashboard includes a match-scoped chat assistant. Angular posts the user's question and
short conversation history to `POST /api/ai/chat`. Node.js loads match evidence from MySQL
and sends it to Python. Python uses LangGraph and a selectable Groq, Gemini, or Ollama provider to
choose relevant evidence tools and formulate an answer. Node.js remains the Angular-facing
API and database owner.

Set `AI_PROVIDER=groq`, `gemini`, or `ollama` in `ai-backend/.env`, then configure
the selected provider. Ollama uses `OLLAMA_MODEL=qwen2.5:3b` and
`OLLAMA_BASE_URL=http://localhost:11434` by default and requires Ollama to be running
with that model installed. Groq is the default. See `ai-backend/.env.example`; never
commit API keys.
Conversation history is client-supplied and not persisted by the Python service.

### Provisional team suggestions in chat

Ask the chat assistant to suggest an XI. It uses the existing squad and player-stat evidence
tools, then composes a provisional team from their results. The prompt requests 1-4
wicketkeepers, 3-6 batters, 1-4 all-rounders, 3-6 bowlers, and no more than 7 players from
either side; the response must use only supplied player records. Fantasy credits are missing
from the seed data, so suggestions are not validated against a credit limit. DEMO statistics
are illustrative, not verified match data or guaranteed predictions.

## Request flow

Angular button handlers call `ApiService`, which uses `HttpClient` and RxJS. Express routes select a controller, controllers call services, and services execute parameterized MySQL joins through `mysql2/promise`. A centralized middleware function handles missing routes and server errors.
