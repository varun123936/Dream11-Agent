# Dream11 Genie backend: endpoint tests

This guide covers the Express API in this folder. The database must already be created
and seeded from `database/dream11_genie.sql`.

## Before testing

1. In PowerShell, open this folder and start the API:

   ```powershell
   Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\Dream11-node-ang\backend"
   npm start
   ```

2. Keep the terminal open. The API listens on `http://localhost:3000` unless `PORT`
   is changed in `.env`.
3. Ensure `.env` has the correct MySQL connection settings, especially `DB_PASSWORD`.
   Do not share or commit `.env`.
4. Choose `AI_PROVIDER=groq`, `AI_PROVIDER=gemini`, or `AI_PROVIDER=ollama` in
   `.env`. Groq and Gemini need their matching API key. Ollama must be running
   locally with its selected model downloaded. Restart the backend after changing
   provider settings.

### Switch between Groq, Gemini, and Ollama

The chat model provider is selected when the backend starts. To use Groq, set:

```env
AI_PROVIDER=groq
GROQ_MODEL=openai/gpt-oss-20b
GROQ_API_KEY=your-groq-key
```

To switch to Gemini, set:

```env
AI_PROVIDER=gemini
GEMINI_MODEL=gemini-2.5-flash
GEMINI_API_KEY=your-gemini-key
```

Keep both provider keys in `.env` if you want to switch by changing only
`AI_PROVIDER`. Never commit `.env` or paste real keys into chat. Restart `npm start`
after changing the selected provider or model.

To use Ollama locally, start Ollama and download the default model:

```powershell
ollama pull qwen2.5:3b
```

Then set these values in `.env`:

```env
AI_PROVIDER=ollama
OLLAMA_MODEL=qwen2.5:3b
OLLAMA_BASE_URL=http://localhost:11434
```

Ollama needs no cloud API key. Change `OLLAMA_BASE_URL` for a different Ollama
server, or `OLLAMA_MODEL` for a different model already downloaded there.

All successful API responses have this outer shape:

```json
{
  "success": true,
  "message": "A short result message",
  "data": {}
}
```

## Endpoints

### 1. Health check

**Request**

```http
GET http://localhost:3000/api/health
```

**Sample response**

```json
{
  "success": true,
  "message": "API is healthy",
  "data": null
}
```

This endpoint checks that Express is running. It does not check MySQL.

### 2. List matches

**Request**

```http
GET http://localhost:3000/api/matches
```

**Sample response**

```json
{
  "success": true,
  "message": "Matches retrieved successfully",
  "data": [
    {
      "match_id": 1,
      "match_name": "RCB vs GT - IPL 2026 Final",
      "season": 2026,
      "match_type": "FINAL",
      "match_date": "2026-05-31",
      "venue": "Narendra Modi Stadium, Ahmedabad",
      "status": "COMPLETED",
      "team1_code": "RCB",
      "team1_name": "Royal Challengers Bengaluru",
      "team2_code": "GT",
      "team2_name": "Gujarat Titans"
    }
  ]
}
```

Use the returned `match_id` in the following requests. The backend formats this SQL
`DATE` field as `YYYY-MM-DD` to avoid timezone-related day changes.

### 3. Get match squads

Replace `1` with a `match_id` returned by `/api/matches`.

**Request**

```http
GET http://localhost:3000/api/matches/1/squads
```

**Sample response**

```json
{
  "success": true,
  "message": "Match squads retrieved successfully",
  "data": [
    {
      "match_squad_id": 1,
      "selection_type": "STARTING_XI",
      "is_wicketkeeper": 0,
      "availability_status": "AVAILABLE",
      "fantasy_credits": null,
      "team_id": 1,
      "team_code": "RCB",
      "team_name": "Royal Challengers Bengaluru",
      "player_id": 1,
      "player_name": "Virat Kohli",
      "primary_role": "BATTER",
      "batting_style": "Right-hand bat",
      "bowling_style": null
    }
  ]
}
```

The real response contains every squad record for the match.

### 4. Get player statistics

**Request**

```http
GET http://localhost:3000/api/matches/1/player-stats
```

**Sample response**

```json
{
  "success": true,
  "message": "Player statistics retrieved successfully",
  "data": [
    {
      "stat_id": 1,
      "matches_played": 10,
      "runs_scored": 520,
      "batting_average": "65.00",
      "strike_rate": "145.00",
      "wickets_taken": 0,
      "bowling_average": null,
      "economy_rate": null,
      "recent_fantasy_points": [78, 65, 92, 45, 110],
      "data_type": "DEMO",
      "player_id": 1,
      "player_name": "Virat Kohli",
      "primary_role": "BATTER",
      "team_id": 1,
      "team_code": "RCB",
      "team_name": "Royal Challengers Bengaluru"
    }
  ]
}
```

Statistics are illustrative where `data_type` is `DEMO`; they are not verified match
records.

### 5. Get scouting notes (search form evidence)

**Request**

```http
GET http://localhost:3000/api/matches/1/scouting-notes
```

**Sample response**

```json
{
  "success": true,
  "message": "Scouting notes retrieved successfully",
  "data": [
    {
      "note_id": 5,
      "note_type": "ALL_ROUNDER",
      "note_text": "Demo observation: Provides batting and left-arm spin options.",
      "source_name": "Dream11 Genie Demo Dataset",
      "data_type": "DEMO",
      "player_id": 6,
      "player_name": "Krunal Pandya",
      "primary_role": "ALL_ROUNDER",
      "team_id": 1,
      "team_code": "RCB",
      "team_name": "Royal Challengers Bengaluru"
    }
  ]
}
```

Match-level notes can have `null` player and team fields.

### 6. Get pitch report

**Request**

```http
GET http://localhost:3000/api/matches/1/pitch-report
```

**Sample response**

```json
{
  "success": true,
  "message": "Pitch report retrieved successfully",
  "data": {
    "pitch_report_id": 1,
    "pitch_summary": "Demo pitch report for application testing. The surface is assumed to offer batting opportunities, with some assistance for pace and spin bowlers.",
    "batting_friendly": "HIGH",
    "pace_friendly": "MEDIUM",
    "spin_friendly": "MEDIUM",
    "dew_factor": "MEDIUM",
    "expected_first_innings_score": "170-190",
    "source_name": "Dream11 Genie Demo Dataset",
    "data_type": "DEMO"
  }
}
```

If the match has no pitch report, this endpoint returns HTTP `404`.

### 7. Ask the AI assistant

The four evidence tools are internal LangChain tools, not separate public HTTP routes.
The assistant chooses among `get_match_squads`, `get_player_stats`, `search_form`, and
`get_pitch_report` when answering.

**Request**

```http
POST http://localhost:3000/api/ai/chat
Content-Type: application/json
```

```json
{
  "match_id": 1,
  "conversation_id": "chat-example-001",
  "message": "Summarize Virat Kohli's available stats and say whether they are verified.",
  "history": []
}
```

**Sample response**

```json
{
  "success": true,
  "message": "Chat response generated successfully",
  "data": {
    "conversation_id": "chat-example-001",
    "answer": "The supplied figures list 520 runs and a 65.00 batting average. DEMO data warning: these figures are illustrative and are not verified match information.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
}
```

The exact answer and selected tools can vary by question and model response. When the
evidence includes DEMO records, the backend ensures the answer includes a warning.
Conversation history is supplied by the caller and is not stored by the backend.

If the selected provider rejects a generated tool call, the backend recognizes a
tool-validation failure, runs the evidence tools locally, and retries the answer
without asking the provider to call tools again. Fantasy XI requests proactively
load the squad and player-stat evidence first, then ask the provider to compose the
answer without tool calling.

## Run requests from PowerShell

With the API running in another terminal:

```powershell
$base = "http://localhost:3000"
$matches = Invoke-RestMethod "$base/api/matches"
$id = $matches.data[0].match_id

Invoke-RestMethod "$base/api/health"
Invoke-RestMethod "$base/api/matches/$id/squads"
Invoke-RestMethod "$base/api/matches/$id/player-stats"
Invoke-RestMethod "$base/api/matches/$id/scouting-notes"
Invoke-RestMethod "$base/api/matches/$id/pitch-report"

$body = @{
  match_id = $id
  conversation_id = "chat-example-001"
  message = "Summarize Virat Kohli's available stats and say whether they are verified."
  history = @()
} | ConvertTo-Json -Depth 10

Invoke-RestMethod "$base/api/ai/chat" -Method Post -ContentType "application/json" -Body $body
```

## Common errors

| HTTP status | Meaning |
|---|---|
| `400` | The chat request fields are invalid or missing. |
| `404` | The match, pitch report, or API route was not found. |
| `502` | The selected AI provider request failed. |
| `503` | The selected provider credentials/configuration are missing or `AI_PROVIDER` is invalid. |
| `500` | A database or unexpected server error occurred. Check the backend terminal. |

## Backend file purposes

| File | Purpose in simple English |
|---|---|
| `.env` | Private local database, server, and AI provider settings. Keep it out of Git and do not share its values. |
| `.env.example` | Shows how to select Groq, Gemini, or Ollama and which settings to configure, without real credentials. |
| `package.json` | Lists backend dependencies and commands such as `npm start` and `npm test`. |
| `package-lock.json` | Locks the exact dependency versions installed by npm. |
| `src/server.js` | Loads `.env`, starts Express, and closes the database pool on shutdown. |
| `src/app.js` | Sets up Express, CORS, JSON parsing, API routes, and error handling. |
| `src/config/db.js` | Creates the shared MySQL connection pool from environment settings. |
| `src/controllers/ai.controller.js` | Checks chat input and sends valid requests to the chat service. |
| `src/controllers/match.controller.js` | Handles match-list and squad requests. |
| `src/controllers/player.controller.js` | Handles player-stat requests. |
| `src/controllers/scouting.controller.js` | Handles scouting-note requests. |
| `src/controllers/pitch.controller.js` | Handles pitch-report requests. |
| `src/routes/ai.routes.js` | Connects the chat URL to the AI controller. |
| `src/routes/match.routes.js` | Connects match and squad URLs to the match controller. |
| `src/routes/player.routes.js` | Connects the player-stat URL to its controller. |
| `src/routes/scouting.routes.js` | Connects the scouting-note URL to its controller. |
| `src/routes/pitch.routes.js` | Connects the pitch-report URL to its controller. |
| `src/services/chat.service.js` | Loads match evidence, selects Groq, Gemini, or Ollama through LangChain/LangGraph, and enforces DEMO warnings. |
| `src/services/match.service.js` | Reads matches and squads from MySQL. |
| `src/services/player.service.js` | Reads player statistics from MySQL and parses recent fantasy points. |
| `src/services/scouting.service.js` | Reads scouting notes from MySQL. |
| `src/services/pitch.service.js` | Reads the pitch report from MySQL. |
| `src/tools/cricket-tools.js` | Shapes database records into the four evidence formats used by the AI tools. |
| `src/middleware/error.middleware.js` | Returns consistent JSON errors for missing routes and server failures. |
| `test/api-routes.test.js` | Checks the health endpoint and malformed chat requests. |
| `test/chat-service.test.js` | Checks tool registration, LangGraph tool calling, and DEMO warnings. |
| `test/cricket-tools.test.js` | Checks the four evidence data shapes and their DEMO metadata. |

## Last local verification

The `.env` file parsed successfully and the MySQL connection passed. The API smoke test
found 1 match, 24 squad records, 24 player-stat records, 12 scouting notes, and a pitch
report. No `.env` values were copied into this document or terminal output.

The chat flow is covered with a mock model in the automated tests; no live AI provider
request was made during this verification.
