# Dream11 Genie: Beginner's Chronological Walkthrough

This guide follows the root-level application in this repository. Samples use the seeded RCB vs GT match and are representative examples: lists are shortened to one or two rows to make the fields readable, while the actual SQL and chat requests contain all matching rows. The seed script is a demo dataset; an AI answer is generated dynamically and is not guaranteed to match the sample answer below.

## Part 1: Startup Sequence (What Happens When the App Boots Up)

Start the services in this order. The order matters because Node needs MySQL for match data, and Node sends AI requests to the Python service.

### 1. Start MySQL and create the sample database

MySQL listens on port **3306** by default. From the project root, the startup guide initializes its schema and seed rows with:

```powershell
Get-Content -Raw "database\dream11_genie.sql" | mysql -u root -p
```

The script in [database/dream11_genie.sql](database/dream11_genie.sql) creates database `dream11_genie`, then creates and fills `teams`, `matches`, `players`, `match_squad`, `player_match_stats`, `scouting_notes`, and `pitch_reports`.

**Important:** it starts by dropping those seven tables. Do not rerun it where you need to keep existing data.

Example seed facts (IDs shown are what a fresh database will normally assign):

```json
{
  "database": "dream11_genie",
  "team_rows": [
    { "team_id": 1, "team_code": "RCB", "team_name": "Royal Challengers Bengaluru" },
    { "team_id": 2, "team_code": "GT", "team_name": "Gujarat Titans" }
  ],
  "match_row": {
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

Those rows are created by the `INSERT INTO teams` and `INSERT INTO matches` statements in [database/dream11_genie.sql](database/dream11_genie.sql). The script labels stats, notes, and pitch information as `DEMO`.

### 2. Configure local environment files

Node loads `backend/.env` in [backend/src/server.js](backend/src/server.js), before it imports the Express app. The root backend does not include a `.env.example`; provide the following names in your local file:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=<your-local-mysql-password>
DB_NAME=dream11_genie
PORT=3000
FRONTEND_URL=http://localhost:4200
PYTHON_AI_BASE_URL=http://127.0.0.1:8000
```

Replace the placeholder password with your own local MySQL password. Keep the actual `.env` file private; its values are not included here. `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME` are consumed by [backend/src/config/db.js](backend/src/config/db.js). `PORT` and `FRONTEND_URL` are consumed by [backend/src/server.js](backend/src/server.js) and [backend/src/app.js](backend/src/app.js); `PYTHON_AI_BASE_URL` is consumed by [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js).

Python reads provider settings from `ai-backend/.env`. If that file does not exist, copy [ai-backend/.env.example](ai-backend/.env.example), then edit it:

```powershell
if (!(Test-Path "ai-backend\.env")) {
  Copy-Item "ai-backend\.env.example" "ai-backend\.env"
}
notepad "ai-backend\.env"
```

Key settings are `AI_PROVIDER=groq|gemini|ollama`; `GROQ_API_KEY` and `GROQ_MODEL`; `GEMINI_API_KEY` and `GEMINI_MODEL`; or `OLLAMA_BASE_URL` and `OLLAMA_MODEL`. Groq is the default when `AI_PROVIDER` is omitted. Do not overwrite an existing local `.env` or paste a real key into source control.

### 3. Start Python on port 8000

In the first PowerShell terminal:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\ai-backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

If dependencies are not installed yet, `STARTUP.md` uses Python 3.13 and:

```powershell
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

[ai-backend/app/main.py](ai-backend/app/main.py) creates the FastAPI application and mounts its routes under `/api/v1`. The health URL is `http://127.0.0.1:8000/api/v1/health`. Python does **not** open a MySQL connection during startup.

### 4. Start Node on port 3000

In the second terminal:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\backend"
npm install
npm start
```

[backend/src/server.js](backend/src/server.js) calls `app.listen()` on `PORT`, default `3000`. [backend/src/config/db.js](backend/src/config/db.js) creates a MySQL pool using settings such as:

```json
{
  "host": "127.0.0.1",
  "port": 3306,
  "user": "root",
  "password": "<read from DB_PASSWORD>",
  "database": "dream11_genie",
  "waitForConnections": true,
  "connectionLimit": 10,
  "queueLimit": 0
}
```

The pool is created when Node loads the module; the code does not perform a separate startup health query. A database connection is used when a service first calls `db.query()`. Node's Python base URL is `http://127.0.0.1:8000` by default, or whatever `PYTHON_AI_BASE_URL` specifies.

### 5. Start Angular on port 4200

In the third terminal:

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\frontend"
npm install
npm start
```

Angular CLI serves the page at `http://localhost:4200`. The browser API base URL is hardcoded as `http://localhost:3000/api` in [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts); it is not read from an Angular environment variable.

### Startup connection summary

```text
Browser page:    http://localhost:4200
Node API:        http://localhost:3000
Python API:      http://127.0.0.1:8000
MySQL:           127.0.0.1:3306 (or DB_HOST:DB_PORT)

Angular → Node:  http://localhost:3000/api/...
Node → Python:   http://127.0.0.1:8000/api/v1/...
Node → MySQL:    mysql2 pool using DB_HOST, DB_PORT, DB_USER,
                 DB_PASSWORD, DB_NAME
Angular ↛ Python: no direct call in the Angular code
Python ↛ MySQL:   no database driver/connection in the Python code
```

## Part 2: Master Flow Map (Who Talks to Whom?)

`AppComponent` is the dashboard UI. `ApiService` makes browser HTTP requests. Express routes choose controllers. Controllers/services query MySQL and call Python where implemented.

```text
User
  │ clicks a dashboard button or submits chat
  v
Angular AppComponent
  │ calls ApiService method
  v
Angular ApiService
  │ HTTP request to http://localhost:3000/api/...
  v
Node.js Express route
  │ chooses controller function
  v
Node.js controller
  │
  ├─ Chat: ChatService → MySQL SELECTs → map data → Python POST /api/v1/ai/chat
  │                                                   │
  │                                                   ├─ in-process evidence tools
  │                                                   └─ Groq/Gemini/Ollama (chat only)
  │
  └─ Data button: data service → MySQL SELECT → Python tool POST
                                            (current result is discarded)
  │
  v
Node controller response → ApiService Observable → AppComponent state → HTML
```

### Direct answers

- **Does Angular talk directly to Python?** No. `ApiService` in [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) only constructs URLs under `http://localhost:3000/api`. Node is the middleman.
- **Does Python talk directly to MySQL?** No. Node's services use the pool in [backend/src/config/db.js](backend/src/config/db.js). Python receives JSON evidence from Node and processes it in memory.
- **Does the app save chat/history or modify the database?** No database write appears in the active Node routes/services. The browser sends prior chat messages with each chat request; Python does not store them.
- **Is there a WebSocket?** No WebSocket route/client is present; these flows use HTTP REST.

## Part 3: Step-by-Step Walkthrough of the Main Feature (With Sample Data)

The main feature traced here is **asking the match assistant a question**. Unlike a simple dashboard GET, chat shows the complete journey: Angular → Node → MySQL reads → Python → Node → Angular. Example question: “What do Kohli's recent stats show?” The model's actual prose varies, so the answer below is only a possible response.

In every step, a sample list may show one row for readability; the actual request/result includes all rows selected by the SQL.

### Step 1: User -> Angular Component

- **File & Function:** [frontend/src/app/app.component.html](frontend/src/app/app.component.html) form `(ngSubmit)="sendChat()"` -> [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `AppComponent.sendChat()`
- **Endpoint / Query:** No network call yet; Angular handles the form submit.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "chatInput": "What do Kohli's recent stats show?",
    "match": { "match_id": 1 },
    "chatLoading": false
  }
  ```

- **What happens inside:** The user types into the `textarea` bound to `chatInput` and submits the form. `sendChat()` trims the message, checks that a match exists and no chat call is already loading, then builds a history array from the last 12 UI messages.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "message": "What do Kohli's recent stats show?",
    "history": [],
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "chatLoading": true
  }
  ```

### Step 2: Angular Component -> Angular Service

- **File & Function:** [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `AppComponent.sendChat()` -> [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService.chat()`
- **Endpoint / Query:** `POST http://localhost:3000/api/ai/chat`
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** `sendChat()` calls `api.chat(...)` with this object. `ApiService.chat()` uses `HttpClient.post()`; the browser serializes the object as JSON.
- **What is returned (Sample Response JSON):**

  The service returns an Angular `Observable` for the HTTP response; this is the expected response shape, not the response yet received:

  ```json
  {
    "success": true,
    "message": "Chat response generated successfully",
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "The response will be generated from the supplied player evidence.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    }
  }
  ```

### Step 3: Browser HTTP -> Node.js Express Route

- **File & Function:** [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService.chat()` -> [backend/src/app.js](backend/src/app.js) mounts `/api/ai` -> [backend/src/routes/ai.routes.js](backend/src/routes/ai.routes.js) `router.post('/chat', controller.chat)`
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

- **What happens inside:** Express parses JSON using `express.json()` and matches the method/path in `ai.routes.js`. The route calls `ai.controller.chat`; there is no login or token check in this route.
- **What is returned (Sample Response JSON):**

  The route itself does not make a response; it passes control to the controller. Its next internal input is the same body:

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

### Step 4: Node.js Route -> Node.js Controller

- **File & Function:** [backend/src/routes/ai.routes.js](backend/src/routes/ai.routes.js) `router.post('/chat', controller.chat)` -> [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()`
- **Endpoint / Query:** The route invokes `chat(req, res, next)`.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** `chat()` checks that `match_id` is a positive integer, `conversation_id` and `message` are non-empty strings, and `history` is an array. It trims the message and converts the snake_case keys to the service's camelCase argument names.
- **What is returned (Sample Response JSON):**

  This is the object passed internally to `chatService.askMatchAssistant()`:

  ```json
  {
    "matchId": 1,
    "conversationId": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

### Step 5: Node.js Controller -> Node.js Chat Service

- **File & Function:** [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()` -> [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()`
- **Endpoint / Query:** Internal JavaScript function call; not a new HTTP endpoint.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "matchId": 1,
    "conversationId": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": []
  }
  ```

- **What happens inside:** `askMatchAssistant()` first calls `matchService.getMatches()` and confirms that a row with `match_id === 1` exists. If it does not, it throws a 404 error; otherwise it loads squads, stats, scouting notes, and pitch report concurrently.
- **What is returned (Sample Response JSON):**

  This is the service's eventual result shape; it is returned only after the SQL and Python steps below complete:

  ```json
  {
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "answer": "The response will be grounded in the supplied evidence.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

### Step 6: Node.js Match Service -> MySQL

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()` -> [backend/src/services/match.service.js](backend/src/services/match.service.js) `getMatches()` -> [backend/src/config/db.js](backend/src/config/db.js) pool `db.query()`
- **Endpoint / Query:** SQL query to confirm match 1. `getMatches()` selects all matches, then JavaScript finds the requested ID.
- **What is sent (Sample Request JSON):**

  The input to `getMatches()` is no SQL parameter; it executes this query:

  ```sql
  SELECT m.match_id, m.match_name, m.season, m.match_type, m.match_date,
         m.venue, m.status,
         t1.team_code AS team1_code, t1.team_name AS team1_name,
         t2.team_code AS team2_code, t2.team_name AS team2_name
  FROM matches m
  JOIN teams t1 ON t1.team_id = m.team1_id
  JOIN teams t2 ON t2.team_id = m.team2_id
  ORDER BY m.match_id
  ```

- **What happens inside:** `mysql2/promise` sends the SQL to the configured MySQL server. The result is a list of joined match/team rows; `chat.service.js` locates the row whose `match_id` is 1.
- **What is returned (Sample Response JSON):**

  ```json
  [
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
  ```

### Step 7: Node.js Data Services -> MySQL

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()` -> [backend/src/services/match.service.js](backend/src/services/match.service.js) `getSquads()`; [backend/src/services/player.service.js](backend/src/services/player.service.js) `getPlayerStats()`; [backend/src/services/scouting.service.js](backend/src/services/scouting.service.js) `getScoutingNotes()`; [backend/src/services/pitch.service.js](backend/src/services/pitch.service.js) `getPitchReport()` -> [backend/src/config/db.js](backend/src/config/db.js) `db.query()`
- **Endpoint / Query:** Four parameterized SQL queries are started together by `Promise.all()`. Each receives `[matchId]`, here `[1]`.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "matchId": 1,
    "mysqlParameters": [1],
    "queries": {
      "squads": "SELECT ms.match_squad_id, ms.selection_type, ms.is_wicketkeeper, ms.availability_status, ms.fantasy_credits, t.team_id, t.team_code, t.team_name, p.player_id, p.player_name, p.primary_role, p.batting_style, p.bowling_style FROM match_squad ms JOIN teams t ON t.team_id = ms.team_id JOIN players p ON p.player_id = ms.player_id WHERE ms.match_id = ? ORDER BY t.team_code, ms.selection_type DESC, p.player_name",
      "stats": "SELECT ps.stat_id, ps.matches_played, ps.runs_scored, ps.batting_average, ps.strike_rate, ps.wickets_taken, ps.bowling_average, ps.economy_rate, ps.recent_fantasy_points, ps.data_type, p.player_id, p.player_name, p.primary_role, t.team_id, t.team_code, t.team_name FROM player_match_stats ps JOIN players p ON p.player_id = ps.player_id JOIN match_squad ms ON ms.match_id = ps.match_id AND ms.player_id = ps.player_id JOIN teams t ON t.team_id = ms.team_id WHERE ps.match_id = ? ORDER BY t.team_code, p.player_name",
      "notes": "SELECT sn.note_id, sn.note_type, sn.note_text, sn.source_name, sn.data_type, sn.created_at, p.player_id, p.player_name, p.primary_role, t.team_id, t.team_code, t.team_name FROM scouting_notes sn LEFT JOIN players p ON p.player_id = sn.player_id LEFT JOIN match_squad ms ON ms.match_id = sn.match_id AND ms.player_id = sn.player_id LEFT JOIN teams t ON t.team_id = ms.team_id WHERE sn.match_id = ? ORDER BY sn.note_type, p.player_name",
      "pitch": "SELECT pitch_report_id, pitch_summary, batting_friendly, pace_friendly, spin_friendly, dew_factor, expected_first_innings_score, source_name, data_type FROM pitch_reports WHERE match_id = ?"
    }
  }
  ```

- **What happens inside:** `mysql2` binds `1` to each `?`; the value is not pasted into SQL by string concatenation. With the default driver options, DECIMAL values are returned as strings; `python-ai.service.toStatsPlayer()` later converts the relevant values to numbers before forwarding them. The result rows are returned to Node, not Python.
- **What is returned (Sample Response JSON):**

  These are representative database result rows before Python-specific mapping. Actual arrays contain the full match result set.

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
    "player_stats": [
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
    "scouting_notes": [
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
    "pitch_report": {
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

### Step 8: Node.js Chat Service -> Node.js Python Adapter

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()` -> [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `createChatContext()` and `chat()`
- **Endpoint / Query:** Internal mapping followed by `POST /api/v1/ai/chat` to Python.
- **What is sent (Sample Request JSON):**

  The `context` below shows one element per list to illustrate the actual schema. The real POST includes all matching squads, player stats, and notes:

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": [],
    "context": {
      "match": {
        "match_id": 1,
        "team1": "RCB",
        "team2": "GT",
        "venue": "Narendra Modi Stadium, Ahmedabad",
        "match_date": "2026-05-31"
      },
      "squads": [
        {
          "player_id": 1,
          "player_name": "Virat Kohli",
          "team": "RCB",
          "role": "BATTER",
          "selection_type": "STARTING_XI",
          "is_wicketkeeper": false,
          "availability_status": "AVAILABLE"
        }
      ],
      "player_stats": [
        {
          "player_id": 1,
          "player_name": "Virat Kohli",
          "team": "RCB",
          "role": "BATTER",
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
      ],
      "scouting_notes": [
        {
          "note_id": 1,
          "player_id": 1,
          "player_name": "Virat Kohli",
          "team": "RCB",
          "note_type": "FORM",
          "note_text": "Demo observation: Consistent top-order batter with strong run-scoring potential.",
          "source_name": "Dream11 Genie Demo Dataset",
          "data_type": "DEMO"
        }
      ],
      "pitch_report": {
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
  }
  ```

- **What happens inside:** `createChatContext()` converts SQL row names into the Python contract (for example `primary_role` becomes `role`, and `team_code` becomes `team`). `chat()` sends that context, user message, and history using Axios; Node does not write any of it to MySQL.
- **What is returned (Sample Response JSON):**

  This is the decoded `data` object Python sends back; the actual `answer` is generated and can differ:

  ```json
  {
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "answer": "The supplied demo stats show 520 runs across 10 matches, a 65.00 batting average, and recent fantasy-point samples of 78, 65, 92, 45, and 110. This is demo data, not verified match information.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

### Step 9: Python FastAPI Route -> Python Chat Service

- **File & Function:** [ai-backend/app/api/routes/chat.py](ai-backend/app/api/routes/chat.py) `chat()` -> [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `answer_chat()`
- **Endpoint / Query:** `POST http://127.0.0.1:8000/api/v1/ai/chat`
- **What is sent (Sample Request JSON):**

  This repeats the representative request shape from Step 8. The example shows one row in each evidence list; the actual request contains the full query results. Its schema is in [ai-backend/app/api/schemas/chat_schemas.py](ai-backend/app/api/schemas/chat_schemas.py); `match_id` must match `context.match.match_id`.

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "message": "What do Kohli's recent stats show?",
    "history": [],
    "context": {
      "match": { "match_id": 1, "team1": "RCB", "team2": "GT", "venue": "Narendra Modi Stadium, Ahmedabad", "match_date": "2026-05-31" },
      "squads": [
        {
          "player_id": 1,
          "player_name": "Virat Kohli",
          "team": "RCB",
          "role": "BATTER",
          "selection_type": "STARTING_XI",
          "is_wicketkeeper": false,
          "availability_status": "AVAILABLE"
        }
      ],
      "player_stats": [
        { "player_id": 1, "player_name": "Virat Kohli", "team": "RCB", "role": "BATTER", "matches_played": 10, "runs_scored": 520, "batting_average": 65, "strike_rate": 145, "wickets_taken": 0, "bowling_average": null, "economy_rate": null, "recent_fantasy_points": [78, 65, 92, 45, 110], "data_type": "DEMO" }
      ],
      "scouting_notes": [
        {
          "note_id": 1,
          "player_id": 1,
          "player_name": "Virat Kohli",
          "team": "RCB",
          "note_type": "FORM",
          "note_text": "Demo observation: Consistent top-order batter with strong run-scoring potential.",
          "source_name": "Dream11 Genie Demo Dataset",
          "data_type": "DEMO"
        }
      ],
      "pitch_report": {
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
  }
  ```

- **What happens inside:** FastAPI/Pydantic checks field names, limits, and types. `answer_chat()` selects the configured model, builds a LangGraph flow, and makes the evidence tools available. Each evidence list in the example contains one representative row; the actual request contains the full evidence rows.
- **What is returned (Sample Response JSON):**

  FastAPI returns an envelope; an example successful response is:

  ```json
  {
    "success": true,
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "Example generated answer based on supplied demo data.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    },
    "message": "Chat response generated successfully"
  }
  ```

### Step 10: Python Chat Graph -> Python Evidence Tool (Internal)

- **File & Function:** [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `build_chat_tools()` / `build_chat_graph()` -> [ai-backend/app/tools/player_stats_tool.py](ai-backend/app/tools/player_stats_tool.py) `get_player_stats()`
- **Endpoint / Query:** No HTTP endpoint and no SQL query for this internal step. LangGraph invokes a Python function using the already received context.
- **What is sent (Sample Request JSON):**

  ```json
  {
    "match_id": 1,
    "players": [
      {
        "player_id": 1,
        "player_name": "Virat Kohli",
        "team": "RCB",
        "role": "BATTER",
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

- **What happens inside:** The model decides which evidence tool is relevant; for this example it may call `get_player_stats`. The function reshapes the evidence into a result and returns it to LangGraph/the model; it does not query MySQL or call a separate HTTP API.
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

### Step 11: Python API -> Node.js Chat Service

- **File & Function:** [ai-backend/app/api/routes/chat.py](ai-backend/app/api/routes/chat.py) `chat()` -> Axios response handling in [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `callPython()` / `chat()` -> [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()`
- **Endpoint / Query:** HTTP response to Node's `POST /api/v1/ai/chat` request.
- **What is sent (Sample Request JSON):**

  The Python service sends its success envelope:

  ```json
  {
    "success": true,
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "The supplied demo stats show 520 runs across 10 matches.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    },
    "message": "Chat response generated successfully"
  }
  ```

- **What happens inside:** Node's `callPython()` checks `response.data.success` and returns `response.data.data`. `askMatchAssistant()` returns that data to the controller. If Python cannot be reached, times out, or returns an error, Node translates the failure to an HTTP error rather than saving a fallback answer.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "answer": "The supplied demo stats show 520 runs across 10 matches.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

### Step 12: Node.js Controller -> Angular HTTP Response

- **File & Function:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()` -> [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()`
- **Endpoint / Query:** `POST /api/ai/chat` response; no database write.
- **What is sent (Sample Request JSON):**

  The controller receives the service result:

  ```json
  {
    "conversation_id": "chat-1730000000000-a1b2c3d4",
    "answer": "The supplied demo stats show 520 runs across 10 matches.",
    "tools_used": ["get_player_stats"],
    "data_types": ["DEMO"]
  }
  ```

- **What happens inside:** The controller wraps the service result with `success: true` and a message. The Express response travels through the browser's pending `HttpClient` request back to Angular.
- **What is returned (Sample Response JSON):**

  ```json
  {
    "success": true,
    "message": "Chat response generated successfully",
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "The supplied demo stats show 520 runs across 10 matches.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    }
  }
  ```

### Step 13: Angular HTTP Response -> Angular UI

- **File & Function:** [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService.chat()` -> [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `AppComponent.sendChat()` -> [frontend/src/app/app.component.html](frontend/src/app/app.component.html) chat message template
- **Endpoint / Query:** RxJS `Observable` success callback; no new HTTP request.
- **What is sent (Sample Request JSON):**

  The Observable emits the HTTP response:

  ```json
  {
    "success": true,
    "message": "Chat response generated successfully",
    "data": {
      "conversation_id": "chat-1730000000000-a1b2c3d4",
      "answer": "The supplied demo stats show 520 runs across 10 matches.",
      "tools_used": ["get_player_stats"],
      "data_types": ["DEMO"]
    }
  }
  ```

- **What happens inside:** `sendChat()` appends the answer and its `tools_used`/`data_types` to `chatMessages`, then clears `chatLoading`. The template displays the answer and, because `data_types` contains `DEMO`, displays the warning that evidence is illustrative.
- **What is returned (Sample Response JSON):**

  There is no further JSON response; the visible UI is approximately:

  ```text
  Dream11 Genie
  The supplied demo stats show 520 runs across 10 matches.
  Evidence tools: get_player_stats
  Some evidence is illustrative demo data, not verified match information.
  ```

### What did MySQL save in this feature?

Nothing. The chat workflow performs SELECT queries only. Match information and evidence move from MySQL to Node, then from Node to Python; neither the question nor answer is inserted into a database table. The user-history list stays in Angular and is sent again on the next chat request.

## Part 4: Secondary Workflows (Auth, CRUD, or Background Tasks)

### Authentication and authorization

There is **no authentication workflow** in the active code. No login endpoint, user table, password check, token issuance, auth middleware, or route authorization appears in [backend/src/app.js](backend/src/app.js) or the registered route files. The body of a chat request contains no user identity:

```json
{
  "match_id": 1,
  "conversation_id": "client-generated-id",
  "message": "Question",
  "history": []
}
```

`conversation_id` is generated by `AppComponent.createConversationId()` and is not proof of identity. CORS in `backend/src/app.js` restricts which browser origin may read responses; it is not a user login or API access-control mechanism.

### CRUD operations

CRUD means create, read, update, and delete. The active browser API implements **read** endpoints for match data and one POST for running the assistant; the chat POST is not a database create operation.

| Workflow | HTTP request | Node behavior | Database effect |
|---|---|---|---|
| List matches | `GET /api/matches` | `match.controller.getMatches()` calls `match.service.getMatches()` | SELECT only |
| Read squads | `GET /api/matches/1/squads` | `match.controller.getSquads()` reads rows, then calls Python tool | SELECT only; Python result is currently discarded |
| Read player stats | `GET /api/matches/1/player-stats` | `player.controller.getPlayerStats()` reads rows, then calls Python tool | SELECT only; Python result is currently discarded |
| Read scouting notes | `GET /api/matches/1/scouting-notes` | `scouting.controller.getScoutingNotes()` reads rows, then calls Python tool | SELECT only; Python result is currently discarded |
| Read pitch report | `GET /api/matches/1/pitch-report` | `pitch.controller.getPitchReport()` reads one row, then calls Python tool if found | SELECT only; Python result is currently discarded |
| Ask assistant | `POST /api/ai/chat` | `ai.controller.chat()` loads evidence and calls Python | SELECT only; no chat record is inserted |

Example player stats request and response from the browser:

```http
GET http://localhost:3000/api/matches/1/player-stats
```

```json
{
  "success": true,
  "message": "Player statistics retrieved successfully",
  "data": [
    {
      "stat_id": 1,
      "matches_played": 10,
      "runs_scored": 520,
      "batting_average": 65,
      "strike_rate": 145,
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

The request and output are handled by `ApiService.getPlayerStats()`, `player.routes.js`, `player.controller.getPlayerStats()`, and `player.service.getPlayerStats()`. Although the browser receives player data, the controller also calls Python and waits; the Python result is not used in that response.

There are no active `POST`/`PUT`/`PATCH`/`DELETE` database endpoints for creating, editing, or deleting teams, matches, players, squads, statistics, notes, or pitch reports.

### Background jobs and other services

There is no scheduled job, queue consumer, message broker, or background worker in the active `backend/` or `ai-backend/` source. The chat and data-tool calls run synchronously as part of the HTTP request. The Python tool endpoints are HTTP APIs called by Node; they are not background tasks.

The four Python tool endpoints are:

```text
POST /api/v1/tools/match-squads
POST /api/v1/tools/player-stats
POST /api/v1/tools/search-form
POST /api/v1/tools/pitch-report
```

They validate and reshape data supplied by Node. Python's `/api/v1/health` is a health response, not a MySQL check. The assistant additionally contacts the selected model provider when answering chat.

### Practical takeaways

- When dashboard data appears, the source of truth is MySQL; Node queries it and responds to Angular.
- When chat runs, Node first reads MySQL, then sends a snapshot of that evidence to Python.
- Python does not read MySQL, and no active workflow saves chat or changes records.
- Angular never calls Python directly.
- The duplicate `Dream11-node-ang/` directory is a separate backend/frontend copy; the root `STARTUP.md` runs the root `backend/`, `frontend/`, and `ai-backend/`.

## Part 5: System Design Concepts & Architectural Patterns Used in This Project

This section names patterns that can be pointed to in the active source. “Not present” means there is no implementation in the root `frontend/`, `backend/`, `ai-backend/`, or `database/` application; a package name or an example environment variable alone does not count as a working feature.

### Architecture & Communication

#### Separate services in one repository (not a single-process monolith)

- **What it is:** A monolith runs its application layers together as one deployable process. Here the browser UI, Express API, Python AI API, and MySQL run as separate processes/services, but their source is kept in one repository.
- **Where:** Angular starts from [frontend/src/main.ts](frontend/src/main.ts) `bootstrapApplication()`; Node starts from [backend/src/server.js](backend/src/server.js) `app.listen()`; Python starts as the FastAPI `app` in [ai-backend/app/main.py](ai-backend/app/main.py); SQL setup is [database/dream11_genie.sql](database/dream11_genie.sql).
- **Why:** The API/data-access work stays in Node while the AI/tooling work uses Python libraries. They can be started and changed independently, although the project does not include the deployment machinery of a mature microservices platform (service discovery, orchestrator, distributed tracing, etc.).

#### Backend-for-Frontend (BFF) behavior; not a general API Gateway

- **What it is:** A Backend-for-Frontend (BFF) is an API shaped for one particular UI. It lets the browser call one backend while that backend gathers data from other services.
- **Where:** [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `ApiService` only calls Node. [backend/src/app.js](backend/src/app.js) mounts the UI-facing routes; [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()` gathers MySQL evidence; [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `createChatContext()` and `chat()` map and forward it to Python.
- **Why:** The browser does not need to know about Python's URL, provider settings, or Python request schema. Node also owns the database connection. This is BFF-like aggregation, not a standalone API Gateway with routing policies, identity enforcement, quotas, or service discovery.

#### REST over HTTP/JSON

- **What it is:** REST-style APIs use HTTP methods and paths to exchange resources/data; JSON is the request/response format here.
- **Where:** Node routes in [backend/src/routes/](backend/src/routes/) expose GET match/squad/stats/notes/pitch paths and POST `/api/ai/chat`. Python routes in [ai-backend/app/api/routes/tools.py](ai-backend/app/api/routes/tools.py), [ai-backend/app/api/routes/chat.py](ai-backend/app/api/routes/chat.py), and [ai-backend/app/api/routes/health.py](ai-backend/app/api/routes/health.py) expose `/api/v1` endpoints.
- **Why:** Ordinary HTTP makes the browser-to-Node and Node-to-Python contracts simple to inspect and test. Responses have success/error JSON envelopes rather than a persistent connection.

#### Asynchronous I/O inside synchronous request/response flows

- **What it is:** `async`/`await` lets a server wait for network or database work without manually blocking its event loop. The user still waits for one HTTP response; this is not a background job.
- **Where:** Node controllers/services use `async` functions and `await`; `chat.service.js::askMatchAssistant()` uses `Promise.all()` for its four evidence reads. [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `callPython()` awaits Axios. FastAPI handlers are `async`, and [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `answer_chat()` awaits LangGraph/model calls.
- **Why:** It lets each request wait for MySQL and model/network results while keeping the code's sequence understandable. Each route completes only after those awaited operations finish; a slow model therefore still keeps the HTTP request open.

#### No real-time transport or queue/worker pattern

- **What it is:** WebSockets/SSE keep a connection open for live updates; a message queue lets work run later in a separate worker.
- **Where:** The active frontend calls `HttpClient.get()`/`post()` in [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts); Python is called by Axios in `python-ai.service.js::callPython()`. No WebSocket/SSE client/server or queue consumer is registered in the active app.
- **Why:** The current demo does not need live match feeds or deferred processing. The consequence is that chat waits for the model response and has no durable job/retry record.

### Data & Storage

#### Relational schema with keys and constraints

- **What it is:** A relational database separates entities into tables and links them with keys. Foreign keys and unique constraints help reject records that violate declared relationships.
- **Where:** [database/dream11_genie.sql](database/dream11_genie.sql) has separate `teams`, `matches`, `players`, and match-specific `match_squad`, `player_match_stats`, `scouting_notes`, and `pitch_reports` tables. For example `matches.team1_id` and `team2_id` reference `teams`; `match_squad` has foreign keys to match/team/player and unique `(match_id, player_id)`; `pitch_reports.match_id` is unique.
- **Why:** Team/player facts can be referenced from match records instead of repeating names in every table, while match-specific squad and evidence data remain tied to a match. The SQL declares primary keys, foreign keys, and unique indexes; it does not declare a separate set of named query indexes or ORM migrations.

#### MySQL connection pooling

- **What it is:** A connection pool reuses a bounded set of database connections instead of opening a new TCP/database connection for every query.
- **Where:** [backend/src/config/db.js](backend/src/config/db.js) calls `mysql.createPool()` with `waitForConnections: true`, `connectionLimit: 10`, and `queueLimit: 0`. The match/player/scouting/pitch services call `db.query()`.
- **Why:** Reuse reduces connection setup overhead and caps connections for one Node process. If Node is run as multiple replicas, each replica gets its own pool, so the aggregate DB connection count must be planned.

#### Small configuration cache, but no match-data cache

- **What it is:** A cache keeps a previously computed value so code does not repeat the same work. This project caches settings, but not database results or AI answers.
- **Where:** [ai-backend/app/config/settings.py](ai-backend/app/config/settings.py) decorates `get_settings()` with `functools.lru_cache`, so the settings object is reused in that Python process. The match data services issue SQL queries when called; no Redis client or in-memory result cache is present.
- **Why:** Reusing parsed settings avoids rebuilding the configuration object. It does not reduce MySQL traffic or model calls.

#### Filtering exists; API pagination does not

- **What it is:** Filtering selects a subset of records; pagination returns a large result in smaller pages.
- **Where:** SQL services filter match-specific data with `WHERE ... match_id = ?`. Angular's `AppComponent.filteredStats` in [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) filters the already-loaded stats by team code (`ALL`, `RCB`, or `GT`).
- **Why:** This is enough for the small seeded match. No list endpoint accepts page/limit/offset or cursor parameters, and no SQL query uses `LIMIT`/`OFFSET`; large datasets would be loaded as full result sets.

#### No explicit transaction workflow

- **What it is:** A transaction groups database changes so they commit together or roll back together (ACID behavior).
- **Where:** The active API services issue SELECT queries through `db.query()`; no `beginTransaction()`, `COMMIT`, or `ROLLBACK` call exists in the active backend.
- **Why:** Current endpoints only read data, so they do not need a multi-write transaction. `Promise.all()` runs reads concurrently; it is **not** a transaction and does not provide a consistent snapshot across those reads.

#### Structured retrieval and LLM tool use; no vector database

- **What it is:** Retrieval-augmented generation (RAG) gives a language model selected evidence before it writes an answer. Vector RAG typically stores embeddings and uses similarity search; tool calling is a way for a model to request specific operations.
- **Where:** [backend/src/services/chat.service.js](backend/src/services/chat.service.js) retrieves the match evidence from MySQL. `python-ai.service.js::createChatContext()` packages it. [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `build_chat_tools()` exposes four in-process evidence tools and `build_chat_graph()` connects them to the model. There is no embedding model, vector index, vector database, or semantic-search service in the active code.
- **Why:** The assistant can ground a response in structured squad/stat/note/pitch data rather than rely only on model memory. It is best described as structured-context/tool-augmented generation (RAG-like retrieval), not vector search.

### Security & Reliability

#### CORS (browser-origin policy), not authentication

- **What it is:** Cross-Origin Resource Sharing (CORS) tells browsers which web origins may read an API response. It does not identify a user or protect the API from non-browser clients.
- **Where:** [backend/src/app.js](backend/src/app.js) calls `cors()` with `FRONTEND_URL` or `http://localhost:4200`. [ai-backend/app/main.py](ai-backend/app/main.py) configures `CORSMiddleware` from `settings.allowed_origins`; [ai-backend/app/config/settings.py](ai-backend/app/config/settings.py) defaults to Angular and Node local origins and splits `CORS_ORIGINS`.
- **Why:** It permits the local Angular page to call the API from a different port. There is no JWT, session, OAuth, or RBAC implementation in the active API; CORS must not be mistaken for access control.

#### Request validation and parameterized SQL

- **What it is:** Input validation checks that a request has the expected types/values before processing. Parameterized SQL binds data separately from the query text, reducing SQL injection risk for those values.
- **Where:** [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()` checks `match_id`, `conversation_id`, `message`, and `history`. Python Pydantic models in [ai-backend/app/api/schemas/chat_schemas.py](ai-backend/app/api/schemas/chat_schemas.py) and [ai-backend/app/api/schemas/tool_schemas.py](ai-backend/app/api/schemas/tool_schemas.py) validate chat/tool fields and several length/list bounds. MySQL services use `WHERE ... = ?` with `[matchId]`.
- **Why:** Bad chat payloads and mismatched Python contracts can be rejected before the model or SQL code runs. Validation is uneven: Node validates chat fields more than GET path IDs, `express.json()` has no project-specific size limit, and the Python tool request lists are not all given explicit maximum lengths.

#### Centralized error responses, timeout mapping, and limited provider retries

- **What it is:** Centralized error handling gives failures a consistent HTTP response. A timeout bounds how long a request waits; retrying repeats a failed provider call.
- **Where:** [backend/src/middleware/error.middleware.js](backend/src/middleware/error.middleware.js) `notFound()` returns 404 and `errorHandler()` logs errors while hiding unexpected 500 details. [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `callPython()` uses a 5-second default Axios timeout, maps timeouts to 504, connection refusal to 503, and Python 422 to Node 400; `chat()` uses 45 seconds. [ai-backend/app/main.py](ai-backend/app/main.py) handles validation errors and unexpected exceptions. [ai-backend/app/api/routes/chat.py](ai-backend/app/api/routes/chat.py) maps missing model config/provider errors to 503/502. In `chat_service.py::create_chat_model()`, Groq/Gemini model options include `max_retries: 2`.
- **Why:** The caller gets bounded waits and understandable status codes instead of an unhandled stack trace. There is no general Axios retry, circuit breaker, or durable retry queue; the provider retry setting does not protect every Node→Python call.

#### Environment-based configuration

- **What it is:** Environment variables keep deployment-specific values, such as ports and credentials, out of application logic.
- **Where:** [backend/src/server.js](backend/src/server.js) loads `backend/.env` with `dotenv`; `db.js` reads `DB_*`; [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) reads `PYTHON_AI_BASE_URL`. Python uses `BaseSettings`/`.env` in [ai-backend/app/config/settings.py](ai-backend/app/config/settings.py), and `chat_service.py` explicitly loads the AI backend `.env` and reads provider keys/models.
- **Why:** Local development can configure MySQL and the selected AI provider without hardcoding secrets in the source. `.gitignore` excludes `.env` files and the repository includes an AI `.env.example`.
- **Configuration caveat:** `OLLAMA_TIMEOUT_SECONDS=150` appears in [ai-backend/.env.example](ai-backend/.env.example), but a source search finds no code reading it. `ChatOllama` is currently configured with a 30-second client timeout in `chat_service.py::create_chat_model()`. Changing the example variable alone therefore does not change the runtime timeout.

### Frontend Engineering

#### Single-page application and standalone component

- **What it is:** A Single Page Application (SPA) loads one web document and updates the visible page as data arrives instead of navigating to a new server-rendered page for every button click. A component groups UI markup and behavior into a reusable unit.
- **Where:** [frontend/src/main.ts](frontend/src/main.ts) calls `bootstrapApplication(AppComponent, appConfig)`. [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) declares a standalone root component with its template and CSS; [frontend/src/app/app.component.html](frontend/src/app/app.component.html) renders the dashboard/chat.
- **Why:** The one-page match dashboard can update its panels in response to API results without full page reloads. The current UI is mostly one root component rather than a large hierarchy of feature components.

#### Component-local state with an injectable API service and RxJS

- **What it is:** State is the data the UI remembers while it is open. RxJS `Observable`s represent values that arrive over time, such as an HTTP response.
- **Where:** `AppComponent` fields (`match`, `squads`, `stats`, `notes`, `pitch`, `chatMessages`, loading/error flags) and handlers `ngOnInit()`, `runFeature()`, and `sendChat()` are in [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts). [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) is `providedIn: 'root'`, uses `HttpClient`, and returns typed `Observable<ApiResponse<T>>` values. [frontend/src/app/app.config.ts](frontend/src/app/app.config.ts) registers `provideHttpClient()`.
- **Why:** UI state and API calls are straightforward for a small dashboard. There is no NgRx/global store, no Angular Signals, and the API service itself does not cache or own page state; requests are handled with direct subscriptions.

#### Router is configured but there are no routes

- **What it is:** A router maps a URL path to a page/component. Guards can prevent a route from opening; lazy loading downloads a feature only when needed.
- **Where:** [frontend/src/app/app.config.ts](frontend/src/app/app.config.ts) calls `provideRouter(routes)`, but [frontend/src/app/app.routes.ts](frontend/src/app/app.routes.ts) exports `routes: Routes = []`.
- **Why:** The current app has one dashboard and no separate navigable pages, so the router provider is not doing feature navigation. There are no route guards or lazy-loaded route components.

#### No HTTP interceptor

- **What it is:** An HTTP interceptor is a shared hook that can add headers, log requests, or normalize errors for every outgoing HTTP call.
- **Where:** [frontend/src/app/app.config.ts](frontend/src/app/app.config.ts) only calls `provideHttpClient()`; it does not register interceptor functions/classes. `ApiService` methods make requests directly.
- **Why:** The current API requires no shared auth header or cross-cutting request behavior. If auth is added, a shared interceptor may be useful for attaching tokens, but it is not implemented now.

### Missing concepts to plan for at 100,000 users

These are recommendations, not claims about existing features. The exact design should follow load tests and product/security requirements.

1. **Identity, authorization, and rate limits:** Add user authentication/authorization and per-user/IP request quotas. This is important both for account/data protection and to prevent a small number of callers from consuming all LLM quota; current routes have no auth middleware or rate limiter.
2. **Data/API caching and controlled freshness:** Cache the mostly read-only match evidence with explicit invalidation/TTL, and serve static frontend assets through a CDN. Current `lru_cache` only caches Python settings, not query results.
3. **Database scale controls:** Add server-side pagination for growing result sets, indexes chosen from measured query plans, and plan pool sizes/read replicas against concurrent load. Current result endpoints return whole match lists, and each Node replica would create a pool of up to 10 connections.
4. **Repeatable horizontal deployment:** Add container/build/deployment definitions, a load balancer or ingress, health/readiness checks, centralized secrets, and autoscaling for the Node/Python processes. The checked-in startup guide runs local processes only; there is no active Docker/Kubernetes deployment configuration.
5. **Durable async processing and failure isolation for AI:** For slow/high-volume model work, put requests behind a durable queue with job IDs, bounded retries, dead-letter handling, and status polling or streaming. Current chat waits synchronously up to the Node timeout and has no queue, circuit breaker, or durable retry record.
