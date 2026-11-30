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
