# Dream11 Genie (Node + Angular): End-to-End Walkthrough

This guide covers the project in `Dream11-node-ang/`. It is a separate Angular + Node.js project from the root application. It uses the same root MySQL schema/seed file, `../database/dream11_genie.sql`, but does **not** run a Python service. Its LangChain/LangGraph AI code runs inside the Node backend.

Samples below use the seeded RCB vs GT match. Match/player IDs assume the SQL script has been run against a fresh database. Lists are shortened in examples for readability; the actual services return all rows selected by their queries. The sample statistics, notes, and pitch report are labelled `DEMO`.

## Part 1: Startup Sequence (What Happens When the App Boots Up)

Start MySQL first, then the Node API, then Angular. There are two app processes, plus the database; no Python process is required.

### 1. Initialize MySQL

The schema is not duplicated inside `Dream11-node-ang/`. The project-level SQL file is [../database/dream11_genie.sql](../database/dream11_genie.sql). From the repository root, initialize the local MySQL database with:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11"
Get-Content -Raw "database\dream11_genie.sql" | mysql -u root -p
```

MySQL's normal port is **3306**. The script creates/uses `dream11_genie`, then creates and seeds seven tables: `teams`, `matches`, `players`, `match_squad`, `player_match_stats`, `scouting_notes`, and `pitch_reports`.

**Warning:** the SQL starts with `DROP TABLE IF EXISTS` for those tables. It resets the seeded schema and data; use it only where replacing those records is acceptable.

Example seed data:

```json
{
  "database": "dream11_genie",
  "teams": [
    { "team_id": 1, "team_code": "RCB", "team_name": "Royal Challengers Bengaluru" },
    { "team_id": 2, "team_code": "GT", "team_name": "Gujarat Titans" }
  ],
  "match": {
    "match_id": 1,
    "match_name": "RCB vs GT - IPL 2026 Final",
    "season": 2026,
    "match_type": "FINAL",
    "match_date": "2026-05-31",
    "venue": "Narendra Modi Stadium, Ahmedabad",
    "team1_id": 1,
    "team2_id": 2,
    "status": "COMPLETED"
  }
}
```

### 2. Configure the Node backend

The backend loads `Dream11-node-ang/backend/.env` from [backend/src/server.js](backend/src/server.js). That local file exists in this workspace, but its values are private and are not included here. `API_TESTING.md` documents the variables. If creating or editing it, set the database connection, server port, browser origin, and AI provider settings:

```dotenv
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=<your-local-mysql-password>
DB_NAME=dream11_genie
PORT=3000
FRONTEND_URL=http://localhost:4200

AI_PROVIDER=groq
GROQ_MODEL=openai/gpt-oss-20b
GROQ_API_KEY=<your-provider-key>
```

Replace placeholders with local values. Other supported choices are `AI_PROVIDER=gemini` with `GEMINI_API_KEY` and optional `GEMINI_MODEL`, or `AI_PROVIDER=ollama` with `OLLAMA_MODEL` and `OLLAMA_BASE_URL`. Ollama is a local model server; it typically listens on port **11434**. Groq/Gemini use their cloud provider endpoints through their LangChain packages.

[backend/src/config/db.js](backend/src/config/db.js) reads `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`. It defaults to `localhost:3306`, user `root`, empty password, and database `dream11_genie` if values are absent; configure a real local password instead of relying on the empty-password default.

### 3. Start Node.js on port 3000

In the first application terminal:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\Dream11-node-ang\backend"
npm install
npm start
```

[backend/src/server.js](backend/src/server.js) loads `.env`, starts Express on `PORT` (default **3000**), and closes the HTTP server and MySQL pool on `SIGINT`/`SIGTERM`. [backend/src/config/db.js](backend/src/config/db.js) creates a `mysql2/promise` connection pool; actual SQL queries use it when the API receives a database-backed request.

The backend also serves `GET http://localhost:3000/api/health`. Its response confirms Express is responding, but it does **not** test the MySQL connection.

### 4. Start Angular on port 4200

In a second terminal:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\Dream11-node-ang\frontend"
npm install
npm start
```

Open `http://localhost:4200`. The Angular service uses relative `/api/...` URLs in [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts). The dev-server proxy in [frontend/proxy.conf.json](frontend/proxy.conf.json), enabled by [frontend/angular.json](frontend/angular.json), forwards `/api` to `http://localhost:3000`.

### Startup connections at a glance

```text
Angular browser page:  http://localhost:4200
Angular dev proxy:     /api/* → http://localhost:3000/api/*
Node Express API:      http://localhost:3000
MySQL:                 DB_HOST:DB_PORT (defaults localhost:3306)
Database name:         DB_NAME (defaults dream11_genie)
LLM provider:          selected by AI_PROVIDER in backend/.env
Ollama, if selected:   OLLAMA_BASE_URL (defaults http://localhost:11434)

Angular → Node: HTTP through the Angular /api proxy
Node → MySQL:   mysql2 pool
Node → LLM:     LangChain provider adapter, only for chat
Python:         not part of this project
```

## Part 2: Master Flow Map (Who Talks to Whom?)

The browser sends API calls to the Angular dev server using `/api`. The dev proxy forwards them to Node. Node handles both SQL and AI orchestration; it reads evidence from MySQL and runs the LangChain tools inside the same Node process.

```text
User
 │ clicks a data button or submits a question
 v
Angular AppComponent
 │ calls ApiService method
 v
Angular ApiService
 │ GET/POST /api/... (relative URL)
 v
Angular dev-server proxy (/api → localhost:3000)
 │ forwards HTTP request
 v
Node Express route
 │ calls controller function
 v
Node controller
 ├─ Dashboard data: service → MySQL SELECT → JSON response
 └─ Chat: chat service → MySQL SELECTs → in-process LangChain tools
                                      → Groq / Gemini / Ollama model
                                      ← generated answer
 │
 v
HTTP response → ApiService Observable → AppComponent state → rendered HTML
```

### Who does what?

- **Angular → Node:** Yes, through the `/api` development proxy. The frontend does not contain a Python URL.
- **Node → MySQL:** Yes. Query functions in the Node services use the pool in `backend/src/config/db.js`.
- **Node → AI provider:** Yes. [backend/src/services/chat.service.js](backend/src/services/chat.service.js) selects a LangChain chat model and invokes it from the Node process.
- **Python → anything:** There is no Python service in this project folder, and the Node code does not make an HTTP call to Python.
- **Database writes:** The application API routes shown here read match data. The chat question/history is not persisted.
- **Real-time transport:** No WebSocket or SSE is used; dashboard and chat calls are regular HTTP requests.

## Part 3: Step-by-Step Walkthrough of the Main Feature (With Sample Data)

The main feature is the match-scoped AI assistant. The example asks: “What do Kohli's recent stats show?” Model-generated wording can vary, so the answer shown is illustrative. The key difference from the root project is that Node itself loads MySQL data, defines the tools, calls the language model, and returns the answer—there is no Python hop.

### Step 1: User -> Angular Component

- **File & Function:** [frontend/src/app/app.component.html](frontend/src/app/app.component.html) chat form `(ngSubmit)="sendChat()"` -> [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `AppComponent.sendChat()`
- **Endpoint / Query:** No network request yet; the user submits the form.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "chatInput": "What do Kohli's recent stats show?",
    "match": { "match_id": 1 },
    "chatLoading": false
  }
  ```

- **What happens inside:** `sendChat()` trims the input, checks a match exists and that no chat is already loading, and takes the last 12 UI messages as history. It creates a conversation ID in `createConversationId()`, appends the user question, and marks the chat as loading.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "message": "What do Kohli's recent stats show?",
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "history": [],
    "chatLoading": true
  }
  ```

### Step 2: Angular Component -> Angular API Service

- **File & Function:** [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `AppComponent.sendChat()` -> [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService.chat()`
- **Endpoint / Query:** `POST /api/ai/chat`
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** The Angular service posts this object to the relative URL `${baseUrl}/ai/chat`, where `baseUrl` is `/api`. Angular's `HttpClient` returns an Observable for the future HTTP response.
- **What is returned (Sample Response JSON):**

  The service method's declared response type is `Observable<ApiResponse<ChatReply>>`. This is the expected response shape, not a response already received:

  ```json
  {
    "success": true,
    "message": "Chat response generated successfully",
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "Example answer based on the seeded demo evidence.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    }
  }
  ```

### Step 3: Angular Dev Proxy -> Node Express Route

- **File & Function:** [frontend/angular.json](frontend/angular.json) `serve.options.proxyConfig` -> [frontend/proxy.conf.json](frontend/proxy.conf.json) `/api` rule -> [backend/src/app.js](backend/src/app.js) mounts `aiRoutes` at `/api/ai` -> [backend/src/routes/ai.routes.js](backend/src/routes/ai.routes.js) `router.post('/chat', controller.chat)`
- **Endpoint / Query:** Browser requests `POST http://localhost:4200/api/ai/chat`; the proxy forwards it to `POST http://localhost:3000/api/ai/chat`.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** The proxy forwards the HTTP request; it does not change the JSON body. Express parses JSON with a 1 MB limit, then the `/api/ai/chat` route calls `ai.controller.chat()`.
- **What is returned (Sample Response JSON):**

  The route passes the request to its controller; it does not independently create a response. The body received by the controller remains:

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

### Step 4: Node Route -> Node Chat Controller

- **File & Function:** [backend/src/routes/ai.routes.js](backend/src/routes/ai.routes.js) `router.post('/chat', controller.chat)` -> [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()`
- **Endpoint / Query:** Internal Express handler for `POST /api/ai/chat`.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** `chat()` checks `match_id`, `conversation_id`, `message`, and each history item. It rejects invalid data with HTTP 400 before reading MySQL or calling the model. It permits up to 12 history messages, each with a `user` or `assistant` role and content up to 3,000 characters; the current message is limited to 1,000 characters.
- **What is returned (Sample Response JSON):**

  The controller calls `chatService.answerChat()` with the accepted fields:

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

### Step 5: Chat Controller -> Node Chat Service

- **File & Function:** [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()` -> [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `answerChat()`
- **Endpoint / Query:** Internal JavaScript function call; not an HTTP hop.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** `answerChat()` first creates the selected chat model with `createChatModel()`, then calls `loadMatchContext()` to check for match 1 and load its squads, player stats, scouting notes, and pitch report from MySQL. The context is kept in Node memory for this request; it is not written back to the database.
- **What is returned (Sample Response JSON):**

  The service eventually returns a chat result to the controller:

  ```json
  {
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "answer": "Example answer based on the available DEMO data.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

### Step 6: Node Match Service -> MySQL (Find the Match)

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `loadMatchContext()` -> [backend/src/services/match.service.js](backend/src/services/match.service.js) `getMatchById()` -> [backend/src/config/db.js](backend/src/config/db.js) MySQL pool
- **Endpoint / Query:** Parameterized SQL `WHERE m.match_id = ?`; parameter array `[1]`.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "sql": "SELECT m.match_id, m.match_name, m.season, m.match_type, DATE_FORMAT(m.match_date, '%Y-%m-%d') AS match_date, m.venue, m.status, t1.team_code AS team1_code, t1.team_name AS team1_name, t2.team_code AS team2_code, t2.team_name AS team2_name FROM matches m JOIN teams t1 ON t1.team_id = m.team1_id JOIN teams t2 ON t2.team_id = m.team2_id WHERE m.match_id = ?",
    "parameters": [1]
  }
  ```

- **What happens inside:** `getMatchById()` asks MySQL to join `matches` with both team rows and format the SQL DATE as `YYYY-MM-DD`. If no row is returned, `loadMatchContext()` throws a 404 `Match not found` error.
- **What is returned (Sample Response JSON):**

  ```json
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
  ```

### Step 7: Node Evidence Services -> MySQL

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `loadMatchContext()` -> [backend/src/services/match.service.js](backend/src/services/match.service.js) `getSquads()`; [backend/src/services/player.service.js](backend/src/services/player.service.js) `getPlayerStats()`; [backend/src/services/scouting.service.js](backend/src/services/scouting.service.js) `getScoutingNotes()`; [backend/src/services/pitch.service.js](backend/src/services/pitch.service.js) `getPitchReport()` -> [backend/src/config/db.js](backend/src/config/db.js) pool
- **Endpoint / Query:** Four SQL SELECTs run concurrently with `Promise.all()`. Each receives `[1]` as the match ID parameter.
- **What is sent (Sample Request JSON):**

  These four query labels summarize the SQL calls; each query binds the match ID as `[1]`:

  ```json
  {
    "match_id": 1,
    "parameters": [1],
    "reads": [
      "match.service.getSquads: FROM match_squad JOIN teams JOIN players WHERE match_squad.match_id = ?",
      "player.service.getPlayerStats: FROM player_match_stats JOIN players JOIN match_squad JOIN teams WHERE player_match_stats.match_id = ?",
      "scouting.service.getScoutingNotes: FROM scouting_notes LEFT JOIN players LEFT JOIN match_squad LEFT JOIN teams WHERE scouting_notes.match_id = ?",
      "pitch.service.getPitchReport: FROM pitch_reports WHERE pitch_reports.match_id = ?"
    ]
  }
  ```

- **What happens inside:** These are read-only queries with `?` placeholders; MySQL returns complete result sets for the match. The services parse `recent_fantasy_points` from JSON text if the driver returns it as a string.
- **Exact SQL query shapes (each service passes `[matchId]`):**

  ```sql
  -- match.service.js getSquads()
  SELECT ms.match_squad_id, ms.selection_type, ms.is_wicketkeeper,
         ms.availability_status, ms.fantasy_credits,
         t.team_id, t.team_code, t.team_name,
         p.player_id, p.player_name, p.primary_role, p.batting_style, p.bowling_style
  FROM match_squad ms
  JOIN teams t ON t.team_id = ms.team_id
  JOIN players p ON p.player_id = ms.player_id
  WHERE ms.match_id = ?
  ORDER BY t.team_code, ms.selection_type DESC, p.player_name;

  -- player.service.js getPlayerStats()
  SELECT ps.stat_id, ps.matches_played, ps.runs_scored, ps.batting_average,
         ps.strike_rate, ps.wickets_taken, ps.bowling_average,
         ps.economy_rate, ps.recent_fantasy_points, ps.data_type,
         p.player_id, p.player_name, p.primary_role,
         t.team_id, t.team_code, t.team_name
  FROM player_match_stats ps
  JOIN players p ON p.player_id = ps.player_id
  JOIN match_squad ms ON ms.match_id = ps.match_id AND ms.player_id = ps.player_id
  JOIN teams t ON t.team_id = ms.team_id
  WHERE ps.match_id = ?
  ORDER BY t.team_code, p.player_name;

  -- scouting.service.js getScoutingNotes()
  SELECT sn.note_id, sn.note_type, sn.note_text, sn.source_name, sn.data_type, sn.created_at,
         p.player_id, p.player_name, p.primary_role,
         t.team_id, t.team_code, t.team_name
  FROM scouting_notes sn
  LEFT JOIN players p ON p.player_id = sn.player_id
  LEFT JOIN match_squad ms ON ms.match_id = sn.match_id AND ms.player_id = sn.player_id
  LEFT JOIN teams t ON t.team_id = ms.team_id
  WHERE sn.match_id = ?
  ORDER BY sn.note_type, p.player_name;

  -- pitch.service.js getPitchReport()
  SELECT pitch_report_id, pitch_summary, batting_friendly, pace_friendly,
         spin_friendly, dew_factor, expected_first_innings_score,
         source_name, data_type
  FROM pitch_reports
  WHERE match_id = ?;
  ```

- **What is returned (Sample Response JSON):**

  ```json
  {
    "squads": [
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
    ],
    "playerStats": [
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
    ],
    "scoutingNotes": [
      {
        "note_id": 1,
        "note_type": "FORM",
        "note_text": "Demo observation: Consistent top-order batter with strong run-scoring potential.",
        "source_name": "Dream11 Genie Demo Dataset",
        "data_type": "DEMO",
        "player_id": 1,
        "player_name": "Virat Kohli",
        "primary_role": "BATTER",
        "team_id": 1,
        "team_code": "RCB",
        "team_name": "Royal Challengers Bengaluru"
      }
    ],
    "pitchReport": {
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

### Step 8: Node Chat Service -> In-Process Cricket Tools

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `answerChat()` / `buildChatTools()` -> [backend/src/tools/cricket-tools.js](backend/src/tools/cricket-tools.js) `formatPlayerStats()` (example tool)
- **Endpoint / Query:** Internal function/tool call; no HTTP request and no SQL query in this step.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "players": [
      {
        "player_id": 1,
        "player_name": "Virat Kohli",
        "team_code": "RCB",
        "primary_role": "BATTER",
        "matches_played": 10,
        "runs_scored": 520,
        "batting_average": "65.00",
        "strike_rate": "145.00",
        "wickets_taken": 0,
        "bowling_average": null,
        "economy_rate": null,
        "recent_fantasy_points": [78, 65, 92, 45, 110],
        "data_type": "DEMO"
      }
    ]
  }
  ```

- **What happens inside:** The model may request the named `get_player_stats` tool; LangGraph's `ToolNode` invokes the JavaScript tool. `formatPlayerStats()` changes DB rows into a clean evidence shape, including converting decimal strings to numbers and preserving `DEMO` provenance.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "match_id": 1,
    "players": [
      {
        "player_id": 1,
        "player_name": "Virat Kohli",
        "team": "RCB",
        "role": "BATTER",
        "statistics": {
          "matches_played": 10,
          "runs_scored": 520,
          "batting_average": 65,
          "strike_rate": 145,
          "wickets_taken": 0,
          "bowling_average": null,
          "economy_rate": null,
          "recent_fantasy_points": [78, 65, 92, 45, 110],
          "data_type": "DEMO"
        }
      }
    ]
  }
  ```

### Step 9: Node LangGraph -> Selected Language Model

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `createChatModel()` / `buildChatGraph()` / `answerChat()`
- **Endpoint / Query:** Provider HTTP calls are performed by the LangChain provider package. The application does not construct one universal raw HTTP JSON body; the provider adapter serializes the LangChain messages and tool definitions.
- **What is sent (Sample Request JSON):**

  At the application level, the model receives a system instruction, the chat history/current message, and available tool definitions. A representative logical message/tool request is:

  ```json
  {
    "messages": [
      { "role": "system", "content": "Answer cricket questions only from evidence returned by your tools. Clearly identify DEMO evidence." },
      { "role": "user", "content": "What do Kohli's recent stats show?" }
    ],
    "available_tools": ["get_match_squads", "get_player_stats", "search_form", "get_pitch_report"]
  }
  ```

- **What happens inside:** `createChatModel()` chooses Groq (default), Gemini, or Ollama using `AI_PROVIDER`. LangGraph lets the model request evidence tools and then asks the model to produce its answer from tool output; for a fantasy XI request, `answerChat()` collects squad and stats evidence first and uses the special fallback path.
- **What is returned (Sample Response JSON):**

  A model may return a tool request before it returns the final answer:

  ```json
  {
    "tool_calls": [
      { "name": "get_player_stats", "args": {}, "id": "stats-call" }
    ]
  }
  ```

  This is a representative LangChain tool-call message; real provider message serialization differs by provider.

### Step 10: Language Model -> Node LangGraph

- **File & Function:** Provider adapter -> [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `buildChatGraph()` and `getToolsUsed()`
- **Endpoint / Query:** Return from a model invocation; no separate application HTTP endpoint.
- **What is sent (Sample Request JSON):**

  The model's tool request is passed to the LangGraph tool node:

  ```json
  {
    "name": "get_player_stats",
    "args": {},
    "id": "stats-call",
    "type": "tool_call"
  }
  ```

- **What happens inside:** LangGraph runs the in-process tool from Step 8, adds its evidence to the message list, and calls the model again. The model's final text is read from the last message; `getToolsUsed()` gathers tool names, and `addDemoWarning()` appends a warning if the evidence is demo data and the answer did not already say so.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "answer": "The supplied figures show 520 runs in 10 matches and a 65.00 average. These are DEMO figures, not verified match records.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

### Step 11: Node Controller -> Angular HTTP Response

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `answerChat()` -> [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()` -> Express response
- **Endpoint / Query:** Response to `POST /api/ai/chat`.
- **What is sent (Sample Request JSON):**

  The controller receives the service result:

  ```json
  {
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "answer": "The supplied figures show 520 runs in 10 matches and a 65.00 average. These are DEMO figures, not verified match records.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

- **What happens inside:** `ai.controller.chat()` wraps the returned object in `{success, message, data}` and sends it to the browser. No conversation row is inserted into MySQL.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "success": true,
    "message": "Chat response generated successfully",
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "The supplied figures show 520 runs in 10 matches and a 65.00 average. These are DEMO figures, not verified match records.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    }
  }
  ```

### Step 12: Angular API Service -> Angular UI

- **File & Function:** [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService.chat()` -> [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `AppComponent.sendChat()` -> [frontend/src/app/app.component.html](frontend/src/app/app.component.html) chat template
- **Endpoint / Query:** RxJS Observable success callback; no new HTTP request.
- **What is sent (Sample Request JSON):**

  The `HttpClient` Observable emits the HTTP response:

  ```json
  {
    "success": true,
    "message": "Chat response generated successfully",
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "The supplied figures show 520 runs in 10 matches and a 65.00 average. These are DEMO figures, not verified match records.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    }
  }
  ```

- **What happens inside:** The subscription appends the answer and its evidence metadata to `chatMessages`, then clears `chatLoading`. Angular interpolation renders the answer, tool name, and a visible DEMO warning.
- **What is returned (Sample Response JSON):**

  The UI displays text rather than another JSON response:

  ```text
  Dream11 Genie
  The supplied figures show 520 runs in 10 matches and a 65.00 average.
  Evidence tools: get_player_stats
  DEMO evidence is illustrative and is not verified match information.
  ```

## Part 4: Secondary Workflows (Auth, CRUD, or Background Tasks)

### Dashboard data workflows

When the dashboard starts, `AppComponent.ngOnInit()` calls `ApiService.getMatches()`. Node's `match.controller.getMatches()` calls `match.service.getMatches()`, which joins matches and teams in MySQL. The first match becomes the selected match. A match-data button then calls one corresponding GET endpoint:

| UI action | HTTP endpoint | Controller/service | Result shown |
|---|---|---|---|
| Match Squads | `GET /api/matches/1/squads` | `match.controller.getSquads()` → `match.service.getMatchById()` and `getSquads()` | Team/player cards |
| Player Stats | `GET /api/matches/1/player-stats` | `player.controller.getPlayerStats()` → `player.service.getPlayerStats()` | Stats table |
| Search Form | `GET /api/matches/1/scouting-notes` | `scouting.controller.getScoutingNotes()` → `scouting.service.getScoutingNotes()` | Scouting notes |
| Pitch Report | `GET /api/matches/1/pitch-report` | `pitch.controller.getPitchReport()` → `pitch.service.getPitchReport()` | Pitch report |

Example browser request:

```http
GET http://localhost:4200/api/matches/1/squads
```

The Angular proxy forwards it to Node. The Node response is wrapped as:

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

The actual response contains every matching squad row. Unlike the other project, these GET controllers do not make a Python request; Node returns the MySQL data directly.

### Health and error handling

- `GET /api/health` in [backend/src/app.js](backend/src/app.js) returns `{ "success": true, "message": "API is healthy", "data": null }`. It checks that Express answers, not that MySQL/provider services work.
- [backend/src/middleware/error.middleware.js](backend/src/middleware/error.middleware.js) `notFound()` returns 404 for an unknown route. `errorHandler()` logs errors and returns a generic message for unexpected 500 errors.
- `ai.controller.chat()` returns 400 for invalid chat input. `ChatConfigurationError` in `chat.service.js` is assigned status 503; `ChatProviderError` is assigned status 502.
- `frontend/src/app/app.component.ts` `runFeature()` and `sendChat()` display API errors in the dashboard/chat. A missing pitch-report 404 is treated as an empty pitch state.

### Authentication, CRUD, and background processing

- **Authentication/authorization:** No login, user identity, JWT/session/OAuth, auth middleware, or role checks appear in the active code. `conversation_id` is generated in Angular and is not an identity credential. CORS is not authentication.
- **Database CRUD:** The app's HTTP endpoints read data. There are no API routes to create, update, or delete database records. Chat is a POST for model inference, not a database write.
- **Persistence:** User questions, conversation history, and assistant answers remain in Angular memory and are sent in the request; they are not saved to MySQL.
- **Background jobs:** No message queue, scheduled job, or worker is implemented. Chat and evidence processing run during the HTTP request and return when finished.
- **Python integration:** There is no Python project/service under `Dream11-node-ang/`; the Node backend includes LangChain, LangGraph, and provider packages in [backend/package.json](backend/package.json).

### Local test commands

Backend tests use Node's built-in test runner:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\Dream11-node-ang\backend"
npm test
```

The tests in `backend/test/` cover route health/invalid chat input, cricket-tool formatting, and mocked LangGraph/provider interactions. They do not require a live model provider for the mocked chat cases.

Frontend tests and production build are configured in [frontend/package.json](frontend/package.json):

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\Dream11-node-ang\frontend"
npm test -- --watch=false --browsers=ChromeHeadless
npm run build
```

## Part 5: System Design Concepts & Architectural Patterns Used in This Project

This section describes patterns visible in the `Dream11-node-ang/` source. A feature is considered implemented only when there is code wiring it—not just an environment-variable name or a dependency.

### Architecture & Communication

#### Separate Angular client and Node API, with AI inside Node

- **What it is:** The browser app and API are separate runtime processes. The API also contains the AI orchestration, so there is no separate AI microservice here.
- **Where:** Angular bootstraps in [frontend/src/main.ts](frontend/src/main.ts) `bootstrapApplication()`; Express is started by [backend/src/server.js](backend/src/server.js) `app.listen()`; AI orchestration is in [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `answerChat()`.
- **Why:** The browser UI is deployed/served independently from the API, while the Node backend owns SQL access and the AI workflow. This is a small two-process application plus MySQL, not a Python microservice architecture or a full microservices platform.

#### BFF-like API, not a general API Gateway

- **What it is:** A Backend-for-Frontend (BFF) is an API tailored to a specific UI. It lets the browser ask one backend for data that the backend obtains from other components.
- **Where:** [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService` calls only `/api/...`; Node routes/controllers serve those calls. `chat.service.js::loadMatchContext()` aggregates MySQL results and `answerChat()` invokes the AI provider.
- **Why:** The browser does not need database credentials or provider keys and does not coordinate SQL queries. Node is the UI-facing middle layer, but there is no separate API Gateway product or gateway policy layer.

#### REST over HTTP/JSON and development proxy

- **What it is:** REST-style API methods exchange JSON with normal HTTP request/response semantics. A development proxy forwards browser requests without exposing a different API hostname in frontend code.
- **Where:** Express routes under [backend/src/routes/](backend/src/routes/) register GET data paths and POST chat. [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) uses `HttpClient`; [frontend/proxy.conf.json](frontend/proxy.conf.json) maps `/api` to `http://localhost:3000`, and [frontend/angular.json](frontend/angular.json) enables that proxy.
- **Why:** It keeps local API calls simple and avoids hardcoding a different origin in each Angular method. The proxy is a development-server feature; production still needs a same-origin/reverse-proxy or explicit API URL configuration.

#### Asynchronous I/O, but synchronous user workflow

- **What it is:** `async`/`await` lets Node handle I/O promises without writing nested callbacks. “Synchronous workflow” here means the HTTP response still waits for the required database and model work to finish.
- **Where:** The controllers and services use async functions; `chat.service.js::loadMatchContext()` uses `Promise.all()` to fetch squads/stats/notes/pitch after validating the match. `answerChat()` awaits LangGraph/model calls.
- **Why:** Parallel SQL reads reduce sequential waiting. The user still waits on one chat HTTP response; there is no background job or request handoff.

#### LangChain tools and LangGraph model loop

- **What it is:** Tool calling lets a language model request named functions; a graph decides whether to run a tool or finish the answer.
- **Where:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `buildChatTools()` creates four LangChain tools, `buildChatGraph()` connects assistant and `ToolNode`, and `answerChat()` runs the graph. [backend/src/tools/cricket-tools.js](backend/src/tools/cricket-tools.js) formats MySQL rows for those tools.
- **Why:** The model can ask for squads, stats, scouting notes, or a pitch report rather than being expected to answer from its training alone. The code also has a fallback when a provider rejects a generated tool call, and a special fantasy-XI flow that gathers required squad/stat evidence before model composition.

#### No WebSockets/SSE or message queue

- **What it is:** WebSockets/SSE stream updates over an open connection; queues move long-running work to separate workers.
- **Where:** The active frontend uses `HttpClient` GET/POST, and the chat controller awaits `chat.service.answerChat()`. No socket, SSE route/client, queue producer, or worker is present.
- **Why:** The demo uses request/response chat and dashboard updates. A slow model call occupies the request until it returns or fails.

### Data & Storage

#### Relational design and database constraints

- **What it is:** A relational database separates entities into tables and connects them with primary/foreign keys. Unique constraints prevent duplicate logical records.
- **Where:** [../database/dream11_genie.sql](../database/dream11_genie.sql) defines the seven tables. `matches` references two teams; `match_squad` connects a match/team/player and has `UNIQUE (match_id, player_id)`; `player_match_stats` has unique `(match_id, player_id)`; `pitch_reports.match_id` is unique. The SQL also defines unique team codes and player names.
- **Why:** Teams and players are stored once and reused; squads and statistics remain match-scoped. The schema declares primary/foreign keys and unique indexes, but no ORM or migration tool is used. The setup SQL drops/recreates the tables, so it is a local seed script, not a safe production migration.

#### MySQL connection pool

- **What it is:** A pool reuses database connections across queries instead of opening a new connection each time.
- **Where:** [backend/src/config/db.js](backend/src/config/db.js) calls `mysql.createPool()` with `waitForConnections: true`, `connectionLimit: 10`, and `queueLimit: 0`; `match.service.js`, `player.service.js`, `scouting.service.js`, and `pitch.service.js` call `db.query()`.
- **Why:** It controls connection reuse for one Node process. If multiple Node instances are deployed, their pool limits add together and must be sized against MySQL capacity.

#### Filtering present; no pagination or data-result cache

- **What it is:** Filtering selects matching rows; pagination returns a large set in smaller pages; caching reuses recently computed results.
- **Where:** SQL queries filter with `WHERE ... match_id = ?`; the UI getter `AppComponent.filteredStats` filters stats by team after they are loaded. There are no `LIMIT`/`OFFSET` or cursor parameters, and no Redis or match-result cache in the active app.
- **Why:** A single seeded match is small enough to load at once. Larger datasets need server-side pagination and measured indexes/caching to avoid transferring and querying every row.

#### No explicit database transaction

- **What it is:** A transaction commits multiple database changes together or rolls them all back if part of the operation fails.
- **Where:** Active Node services issue read-only `db.query()` calls; no `beginTransaction()`, `COMMIT`, or `ROLLBACK` is used.
- **Why:** The app's endpoints do not write records. The four concurrent reads in `loadMatchContext()` use `Promise.all()`, which is not an ACID transaction and does not guarantee a single shared snapshot.

#### Structured retrieval, but no vector database

- **What it is:** Retrieval-augmented generation (RAG) supplies relevant stored evidence to a language model before it answers. Vector RAG uses embeddings and similarity search to find semantically related documents.
- **Where:** `chat.service.js::loadMatchContext()` retrieves structured MySQL rows and `buildChatTools()` exposes them as tools. There is no embedding model, vector store, or semantic-search integration in [backend/package.json](backend/package.json) or the active source.
- **Why:** The assistant can ground answers in the current match's squads and demo evidence. This is structured-data/context-grounded generation, not vector-search RAG.

### Security & Reliability

#### CORS and bounded JSON body

- **What it is:** CORS allows browser pages from configured origins to read API responses. A JSON body limit prevents very large request bodies from being parsed without bound.
- **Where:** [backend/src/app.js](backend/src/app.js) sets `cors({ origin: process.env.FRONTEND_URL || 'http://localhost:4200' })` and `express.json({ limit: '1mb' })`.
- **Why:** It permits the local Angular app and sets a basic request-body bound. CORS is not authentication and does not stop non-browser clients from calling the API.

#### Chat validation and parameterized queries

- **What it is:** Validation rejects malformed values before processing. Parameterized queries keep user-controlled values separate from SQL syntax.
- **Where:** [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()` validates chat fields/history; its `isValidHistory()` enforces 12 entries, roles, nonempty content, and maximum 3,000 characters per item. MySQL services use `?` placeholders and `[matchId]`. LangChain tool schemas use Zod in [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `buildChatTools()`.
- **Why:** Bad chat requests fail before the database/model path; the ID parameter is not interpolated into SQL. GET path IDs are converted with `Number()` but are not all explicitly checked as positive integers before querying.

#### Error responses, provider timeouts/retries, and shutdown cleanup

- **What it is:** Error middleware converts failures into HTTP responses; timeouts bound waits; graceful shutdown closes resources before process exit.
- **Where:** [backend/src/middleware/error.middleware.js](backend/src/middleware/error.middleware.js) `notFound()` and `errorHandler()` provide JSON errors. `chat.service.js::createChatModel()` assigns Groq a 30-second timeout and Groq/Gemini retry settings; chat errors are assigned 502/503 statuses. [backend/src/server.js](backend/src/server.js) `shutDown()` closes the HTTP server and calls `db.end()`.
- **Why:** Errors have a predictable outer shape and Node releases the MySQL pool during normal termination. There is no general circuit breaker or durable retry policy; Gemini has `maxRetries: 2` configured but no explicit timeout in this code, and Ollama has no explicit timeout option shown here.

#### Environment configuration and AI provider selection

- **What it is:** Environment variables keep deployment-specific settings and secret keys outside source code.
- **Where:** `server.js` loads `backend/.env`; `db.js` reads `DB_*`; `chat.service.js::createChatModel()` reads `AI_PROVIDER`, provider keys, model names, and Ollama URL. The nested backend directory has `.env` but no `.env.example`; [backend/API_TESTING.md](backend/API_TESTING.md) documents example variable names and warns not to commit credentials.
- **Why:** The same Node code can connect to a local MySQL instance and select Groq, Gemini, or Ollama through configuration. The provider API key is used by Node's LangChain adapter, not by Python.

### Frontend Engineering

#### Angular SPA and standalone component

- **What it is:** A Single Page Application loads one browser page and updates its content as data arrives. Components combine a piece of UI with its state and behavior.
- **Where:** [frontend/src/main.ts](frontend/src/main.ts) bootstraps standalone `AppComponent`. [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) contains dashboard and chat behavior; [frontend/src/app/app.component.html](frontend/src/app/app.component.html) renders the panels and buttons.
- **Why:** The dashboard changes its data panels without a full-page navigation. The current UI is centered on one root component rather than many feature components.

#### Component-local state, injectable service, and RxJS

- **What it is:** Component state holds values needed while the page is open. An Angular service shares API-call behavior, and RxJS Observables represent asynchronous HTTP results.
- **Where:** `AppComponent` stores `match`, `squads`, `stats`, `notes`, `pitch`, chat messages, loading/errors, and filter state. [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) is root-injected and returns `Observable<ApiResponse<T>>`; [frontend/src/app/app.config.ts](frontend/src/app/app.config.ts) registers `provideHttpClient()`.
- **Why:** This is sufficient for a small dashboard. There is no NgRx/global store or Signals-based state management; request results are subscribed to by the component.

#### Proxy configured; router has no routes

- **What it is:** A development proxy forwards API calls to Node. A router maps frontend paths to pages.
- **Where:** [frontend/angular.json](frontend/angular.json) sets `proxyConfig`, and [frontend/proxy.conf.json](frontend/proxy.conf.json) forwards `/api` to port 3000. [frontend/src/app/app.config.ts](frontend/src/app/app.config.ts) provides the router, but [frontend/src/app/app.routes.ts](frontend/src/app/app.routes.ts) exports an empty route list.
- **Why:** The proxy avoids a hardcoded API host during local development. The UI currently has one page, so there are no route guards or lazy-loaded feature routes.

#### No HTTP interceptor

- **What it is:** An interceptor is a shared hook for every HTTP request/response, often used for auth headers or common error handling.
- **Where:** `app.config.ts` calls `provideHttpClient()` without registering interceptor functions/classes.
- **Why:** The current API has no auth token to attach and each component handles its own loading/error state.

### 3–5 Missing Concepts to Add Before Scaling to 100,000 Users

These are recommendations, not features already in the repository. Validate them with load/security tests and product requirements.

1. **Authentication, authorization, and rate limits:** Add user identity/permissions and per-user/IP request quotas. This protects future user-specific data and limits costly provider abuse; no auth middleware or rate limiter is registered now.
2. **Caching and static asset delivery:** Cache stable match evidence with explicit freshness/invalidation and serve frontend assets through a CDN. There is no application data cache in the current Node service.
3. **Database query scaling:** Add server-side pagination, indexes based on measured query plans, and plan pool capacity/read replicas. The current endpoints return full match result arrays and each Node instance has a pool limit of 10.
4. **Repeatable horizontal deployment:** Containerize the API/UI, add load balancing, readiness checks, secret management, and scale-out for Node instances. The checked-in project documents local `npm start`/`ng serve` commands but no Docker or orchestration configuration.
5. **Durable asynchronous AI jobs and resilience:** For high chat volume or slow providers, add a queue, job IDs, bounded retries/dead-letter handling, and polling or response streaming. Today each chat request waits synchronously for LangGraph/provider completion and has no durable job state.
