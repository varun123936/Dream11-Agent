# Agent Tool Loop: Angular + Node.js + Python Project

This guide explains the AI tool loop in the root Dream11 Genie project. The browser UI is Angular, Node.js reads MySQL and calls the Python API, and Python runs the LangChain/LangGraph agent. Python's chat tools work with evidence already included in the chat request; they do not query MySQL.

## 1. The short answer: how does the LLM select a tool?

The model considers:

1. The user's question and conversation history.
2. The system prompt, which tells it when to use tools and what evidence rules to follow.
3. The registered tool names, descriptions, and argument schemas.

In [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py), `build_chat_tools()` defines four tools and describes what each provides. `build_chat_graph()` makes them available to the model with `model.bind_tools(tools)`. The model can then return a structured request for one or more tools, or return a final answer.

**The real match data is used too, but in a different way.** Node loads match evidence from MySQL and sends the structured context to Python. Python's tool functions capture that context. The initial LLM conversation contains the system prompt and user/history messages; the full context is not inserted into those messages. When the model requests a tool, the Python runtime executes the function and returns its evidence to the model.

So:

- **Descriptions and the question guide the initial tool choice.**
- **The loaded context supplies the evidence returned by the chosen tool.**
- **Python/LangGraph executes the tool, not the LLM.**

The model's choice is not a deterministic phrase-to-tool mapping. It may select different relevant tools for similar questions, and the answer can vary. The system prompt guides the model, but it does not guarantee a particular selection.

## 2. Which component does what?

```text
User
  │ asks a question
  ▼
Angular component ── POST /api/ai/chat ──► Node.js API
                                            │
                                            ├── queries MySQL for match evidence
                                            │
                                            └── POST /api/v1/ai/chat + evidence ──► Python
                                                                                     │
                                                        model sees question + tools ─┤
                                                                                     ▼
                                                           model requests a tool (or answers)
                                                                                     │
                                                                                     ▼
                                                               LangGraph ToolNode runs Python tool
                                                                                     │
                                                        tool result returned to model ◄┘
                                                                                     │
                                                       Python response ◄─────────────┘
                         Angular ◄── Node.js ◄── Python
```

In this chat flow, **Node.js is the only layer that connects to MySQL**. Node sends the relevant records in the Python chat request. The Python tool functions format/use that in-memory request context; they do not call Node, make an HTTP request to a tool endpoint, or issue SQL.

The Python service also exposes separate `POST /api/v1/tools/...` endpoints. Node uses those for certain standalone data-processing routes. They are **not** the tools LangGraph executes during the chat loop.

## 3. Example questions and likely evidence

These are examples, not hardcoded routing rules. A model may use more than one tool when the question calls for comparison or additional evidence.

| Example question | Likely tool(s) | Project-specific behavior |
|---|---|---|
| “Generate the best Dream11 squad.” | `get_match_squads` and `get_player_stats` | The system prompt explicitly instructs the model to call both tools before suggesting an XI. The model still requests the tools; application code does not force-run them based on a regex. |
| “Which players are in the squads, and who is available?” | `get_match_squads` | Returns supplied teams, roles, selection types, and availability statuses. |
| “Who has been in good form recently?” | `get_player_stats`; possibly `search_form` | The model can consider recent fantasy points and the supplied scouting notes. There is no separate computed form score. |
| “Does the pitch favor spin or pace?” | `get_pitch_report` | Returns the supplied pitch report, or a report with `pitch_report: null` if none exists. |
| “Compare two batters.” | `get_player_stats`; possibly `search_form` | The stats tool returns the supplied list for the match. Its schema has no player-name argument; the model compares the relevant returned records. |
| “What are their fantasy credits?” | No credit tool exists | The system prompt says credits are missing and the XI is not validated against a credit limit. The assistant should not invent credit values. |
| “Who will definitely win?” | No winner-prediction tool exists | Tools provide match evidence, not a prediction engine. The prompt forbids presenting an outcome as guaranteed. |
| A question about another match | No valid evidence for that match | The system prompt restricts the assistant to the supplied RCB vs GT match and asks it to explain that limitation. |

Tool selection is not the same as data retrieval. The tools do not search across MySQL or accept a player name to query. Node fetches the match's evidence first; the tools expose selected parts of that context to the model.

## 4. Full example: “Generate the best Dream11 squad”

The project calls this a **fantasy XI**. The walkthrough follows the normal LangGraph path. For this request, the Python system prompt tells the model to call `get_match_squads` and `get_player_stats` before building the XI. Unlike the Node-only project variant, this Python chat service does not use a regex to force-run those tools; the model makes the structured tool requests in response to the prompt.

The possible tool calls and final team below illustrate the flow. Model output can vary, and the example lineup is not a verified recommendation. The database seed is marked `DEMO`.

### Step 1: Angular sends the request to Node.js

- **Files/functions:** [frontend/src/app/app.component.ts](frontend/src/app/app.component.ts) `sendChat()` -> [frontend/src/app/api.service.ts](frontend/src/app/api.service.ts) `chat()`
- **Endpoint:** `POST /api/ai/chat`
- **Request body:**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-xi-001",
    "message": "Generate the best Dream11 squad",
    "history": []
  }
  ```

`sendChat()` trims the question, adds the selected match and recent chat history, and subscribes to the HTTP response. Angular does not decide which AI tools should run.

### Step 2: Node validates the request and reads MySQL

- **Files/functions:** [backend/src/routes/ai.routes.js](backend/src/routes/ai.routes.js) `router.post('/chat', controller.chat)` -> [backend/src/controllers/ai.controller.js](backend/src/controllers/ai.controller.js) `chat()` -> [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()`
- **What happens:** The controller validates the match ID, conversation ID, question, and history. `askMatchAssistant()` confirms that the match exists, then concurrently reads squads, player stats, scouting notes, and the pitch report through Node's MySQL-backed services.
- **Example RCB squad row from the SQL seed:**

  ```json
  {
    "player_id": 1,
    "player_name": "Virat Kohli",
    "team": "RCB",
    "role": "BATTER",
    "selection_type": "STARTING_XI",
    "is_wicketkeeper": false,
    "availability_status": "AVAILABLE"
  }
  ```

- **Example stats row from the SQL seed:**

  ```json
  {
    "player_id": 1,
    "player_name": "Virat Kohli",
    "team": "RCB",
    "role": "BATTER",
    "matches_played": 10,
    "runs_scored": 520,
    "batting_average": 65,
    "strike_rate": 145,
    "recent_fantasy_points": [78, 65, 92, 45, 110],
    "data_type": "DEMO"
  }
  ```

The seed contains 24 squad entries across RCB and GT, and fantasy credits are `NULL`. These sample records are for demonstrating the software flow, not current match advice. MySQL access happens in Node, not in the Python chat tools.

### Step 3: Node sends all match context to Python

- **File/functions:** [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `createChatContext()` -> `chat()` -> `callPython()`
- **Endpoint:** `POST /api/v1/ai/chat` at `PYTHON_AI_BASE_URL` (default `http://127.0.0.1:8000`)
- **Logical request shape:**

  ```json
  {
    "match_id": 1,
    "conversation_id": "chat-xi-001",
    "message": "Generate the best Dream11 squad",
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
        },
        {
          "player_id": 14,
          "player_name": "Jos Buttler",
          "team": "GT",
          "role": "WICKETKEEPER",
          "selection_type": "STARTING_XI",
          "is_wicketkeeper": true,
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
          "batting_average": 65,
          "strike_rate": 145,
          "wickets_taken": 0,
          "bowling_average": null,
          "economy_rate": null,
          "recent_fantasy_points": [78, 65, 92, 45, 110],
          "data_type": "DEMO"
        },
        {
          "player_id": 14,
          "player_name": "Jos Buttler",
          "team": "GT",
          "role": "WICKETKEEPER",
          "matches_played": 9,
          "runs_scored": 360,
          "batting_average": 45,
          "strike_rate": 158,
          "wickets_taken": 0,
          "bowling_average": null,
          "economy_rate": null,
          "recent_fantasy_points": [75, 100, 45, 90, 65],
          "data_type": "DEMO"
        }
      ],
      "scouting_notes": [],
      "pitch_report": null
    }
  }
  ```

This is a shortened example: the actual request includes the match's full supplied squad and stats lists, plus available notes and pitch data. Python validates the structure and match ID with [ai-backend/app/api/schemas/chat_schemas.py](ai-backend/app/api/schemas/chat_schemas.py).

### Step 4: Python prepares the instructions and tool catalog

- **File/functions:** [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `answer_chat()` -> `build_chat_graph()` -> `build_chat_tools()`
- **Tool descriptions registered with the model:**

  | Name | Description | Relevance to an XI |
  |---|---|---|
  | `get_match_squads` | Retrieve supplied match details, team squads, roles and availability. | Limits choices to the supplied match players and roles. |
  | `get_player_stats` | Retrieve supplied player performance statistics and recent fantasy points. | Provides performance evidence and recent point samples. |
  | `search_form` | Retrieve supplied scouting and form notes, including source and demo labels. | Optional extra supplied form evidence; not the two tools explicitly required by the XI instruction. |
  | `get_pitch_report` | Retrieve the supplied pitch report, or report that none was supplied. | Optional conditions evidence; the XI instruction does not require it. |

`build_chat_tools()` closes over the already-validated `request.context`. `model.bind_tools(tools)` exposes names/descriptions/schemas to the LLM. The initial model conversation includes the system prompt and user/history messages, **not the full context rows**. The system prompt specifically says to call `get_match_squads` and `get_player_stats` first for a fantasy XI, select only returned players, follow the role/team constraints, and acknowledge missing credits and DEMO evidence.

### Step 5: The model asks for squad and stats evidence

The model may request both required tools together. A possible structured output is:

```json
{
  "tool_calls": [
    {
      "name": "get_match_squads",
      "args": {},
      "id": "call-squads-1",
      "type": "tool_call"
    },
    {
      "name": "get_player_stats",
      "args": {},
      "id": "call-stats-1",
      "type": "tool_call"
    }
  ]
}
```

The tool schemas take no arguments. This is only the model requesting the calls; it has not executed the Python code or queried MySQL.

### Step 6: LangGraph executes those Python tools

- **File/functions:** [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `build_chat_graph()` / `build_chat_tools()` -> [ai-backend/app/tools/match_squad_tool.py](ai-backend/app/tools/match_squad_tool.py) `get_match_squads()` and [ai-backend/app/tools/player_stats_tool.py](ai-backend/app/tools/player_stats_tool.py) `get_player_stats()`

`tools_condition` routes the assistant message to `ToolNode` because it contains tool calls. `ToolNode` invokes the two matching Python functions. Both format the context received from Node; neither runs SQL or sends an HTTP request.

- **Squad tool result shape (representative excerpt):**

  ```json
  {
    "match_id": 1,
    "total_players": 24,
    "teams": [
      {
        "team": "RCB",
        "players": [
          {
            "player_id": 1,
            "player_name": "Virat Kohli",
            "role": "BATTER",
            "selection_type": "STARTING_XI",
            "is_wicketkeeper": false,
            "availability_status": "AVAILABLE"
          }
        ]
      },
      {
        "team": "GT",
        "players": [
          {
            "player_id": 14,
            "player_name": "Jos Buttler",
            "role": "WICKETKEEPER",
            "selection_type": "STARTING_XI",
            "is_wicketkeeper": true,
            "availability_status": "AVAILABLE"
          }
        ]
      }
    ]
  }
  ```

- **Stats tool result shape (representative excerpt):**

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

Each example shows a representative player, not the full tool output. The actual tools return the complete supplied records for their category. LangGraph appends these tool results to the conversation.

### Step 7: The model builds an XI from the returned evidence

The graph loops from `tools` back to `assistant`. The model sees the question, its tool calls, and both tool results. It must choose 11 distinct players from the returned squad, use their supplied roles and availability, respect the prompt's provisional role ranges and seven-player-per-team maximum, and select captain/vice-captain based on the provided recent fantasy-point evidence. It must not invent players or calculate unsupported statistics.

A possible **illustrative answer** using names and roles in the SQL seed might look like this. The LLM returns natural-language answer text; the following is not a required JSON format, stored result, model test output, or validated fantasy recommendation:

> **Illustrative XI — DEMO evidence; credits are missing, so this is not validated against a credit limit.**
>
> | Role | Player | Team | Selection |
> |---|---|---|---|
> | WICKETKEEPER | Jitesh Sharma | RCB | |
> | WICKETKEEPER | Jos Buttler | GT | |
> | BATTER | Virat Kohli | RCB | |
> | BATTER | Rajat Patidar | RCB | |
> | BATTER | Sai Sudharsan | GT | |
> | ALL_ROUNDER | Krunal Pandya | RCB | |
> | ALL_ROUNDER | Jason Holder | GT | |
> | BOWLER | Josh Hazlewood | RCB | |
> | BOWLER | Bhuvneshwar Kumar | RCB | |
> | BOWLER | Rashid Khan | GT | Captain |
> | BOWLER | Kagiso Rabada | GT | Vice-captain |

This example has two wicketkeepers, three batters, two all-rounders, four bowlers, and six players from RCB (five from GT), so it fits the prompt's composition ranges. The code does not independently validate the model's final XI against these constraints, verify fantasy credits, or guarantee that the recommendation is good. The instruction is in the system prompt, and the LLM produces the answer.

### Step 8: Python returns the answer through Node to Angular

- **Files/functions:** [ai-backend/app/services/chat_service.py](ai-backend/app/services/chat_service.py) `answer_chat()` -> [ai-backend/app/api/routes/chat.py](ai-backend/app/api/routes/chat.py) `chat()` -> Node [backend/src/services/python-ai.service.js](backend/src/services/python-ai.service.js) `callPython()` / `chat()` -> [backend/src/services/chat.service.js](backend/src/services/chat.service.js) `askMatchAssistant()` -> Angular `sendChat()`
- **Python success envelope (answer shortened):**

  FastAPI mounts the chat router under `/api/v1` in [ai-backend/app/main.py](ai-backend/app/main.py); the chat router adds `/ai/chat`, producing `POST /api/v1/ai/chat`.

  ```json
  {
    "success": true,
    "data": {
      "conversation_id": "chat-xi-001",
      "answer": "A model-generated XI with exactly 11 players, roles, team labels, captain, vice-captain, and DEMO/credit-limit caveats.",
      "tools_used": ["get_match_squads", "get_player_stats"],
      "data_types": ["DEMO"]
    },
    "message": "Chat response generated successfully"
  }
  ```

Node unwraps the Python `data` object, wraps it in its own success response, and returns it to Angular. Angular adds the answer and evidence metadata to the chat UI.

## 5. Normal loop vs. fallback

### Normal path: only requested tools execute

1. Python binds the available tool definitions to the model.
2. The model returns zero or more structured tool calls.
3. LangGraph's `tools_condition` routes to `ToolNode` only when calls exist.
4. `ToolNode` executes the requested registered Python functions.
5. Results return to the model, which may call more tools or finish.

The normal path does **not** iterate over and execute every tool just because all four are registered.

### Provider compatibility fallback: all four tools execute

In `build_chat_graph()` the model invocation catches a provider error with code `tool_use_failed`. In that specific case, the fallback explicitly invokes every registered evidence tool, adds their outputs to a message, tells the model not to call tools again, and asks it to answer from that evidence. This is an error-recovery path, not the normal selection behavior.

Other provider/network errors are not converted into a successful-looking answer. `answer_chat()` maps supported provider failures to `ChatProviderError`, and the FastAPI route returns an error response.

## 6. Source code tour: the lines that implement the loop

The snippets below are focused excerpts from the current source. Ellipses mark source lines omitted for readability; line numbers are listed for navigation, and the linked files provide the full context.

### A. Angular creates and sends the question

Source: [app.component.ts `sendChat()`](frontend/src/app/app.component.ts#L88)

```typescript
sendChat(): void {
  const message = this.chatInput.trim();
  if (!message || !this.match || this.chatLoading) return;

  const history = this.chatMessages.slice(-12).map(item => ({
    role: item.role,
    content: item.content
  }));
  this.chatMessages.push({ role: 'user', content: message });
  this.chatInput = '';
  this.chatError = '';
  this.chatLoading = true;

  this.api.chat({
    match_id: this.match.match_id,
    conversation_id: this.conversationId,
    message,
    history
  }).subscribe({
    next: response => {
      this.chatMessages.push({
        role: 'assistant',
        content: response.data.answer,
        tools_used: response.data.tools_used,
        data_types: response.data.data_types
      });
      this.chatLoading = false;
    },
    error: (error: HttpErrorResponse) => {
      this.chatError = error.error?.message || 'The assistant could not answer right now.';
      this.chatLoading = false;
    }
  });
}
```

- **`trim()` and guard:** Ignore blank questions, missing matches, or duplicate submissions while loading.
- **`slice(-12)`:** Include only the most recent 12 displayed messages in the request history.
- **`api.chat(...)`:** Send the current match, conversation ID, question, and history to Node.
- **Success handler:** Display the Python-generated answer and its tool/data metadata.

### B. Node loads MySQL evidence and hands it to Python

Source: [chat.service.js `askMatchAssistant()`](backend/src/services/chat.service.js)

```javascript
const [squads, playerStats, scoutingNotes, pitchReport] = await Promise.all([
  matchService.getSquads(matchId),
  playerService.getPlayerStats(matchId),
  scoutingService.getScoutingNotes(matchId),
  pitchService.getPitchReport(matchId)
]);

const result = await pythonAiService.chat({
  match_id: matchId,
  conversation_id: conversationId,
  message,
  history,
  context: pythonAiService.createChatContext(
    match, squads, playerStats, scoutingNotes, pitchReport
  )
});
```

- **`Promise.all(...)`:** Read the four evidence categories concurrently after validating the match.
- **`createChatContext(...)`:** Convert database rows into the Python API's JSON field names and types.
- **`pythonAiService.chat(...)`:** Send the question and context together to Python's chat endpoint. Python does not query MySQL for this flow.

### C. Python declares tool names and descriptions

Source: [chat_service.py `build_chat_tools()`](ai-backend/app/services/chat_service.py)

```python
@tool("get_player_stats")
def player_stats_evidence() -> str:
    """Retrieve supplied player performance statistics and recent fantasy points."""
    logger.info("AI tool called: get_player_stats")
    stats_request = PlayerStatsRequest(
        match_id=request.match_id,
        players=request.context.player_stats,
    )
    return _json_text(get_player_stats(stats_request))
```

- **`@tool("get_player_stats")`:** Register the function under the name the model can request.
- **Docstring:** Supplies a human-readable description that helps the model determine relevance.
- **`request.context.player_stats`:** Use rows received from Node; do not query MySQL.
- **`get_player_stats(...)`:** Format those rows into a typed Python response; `_json_text(...)` converts it to tool-result text.

The other functions follow the same pattern for squads, scouting notes, and pitch report. They have no parameters, so the model's tool call uses an empty argument object.

### D. Python binds tools and runs the graph

Source: [chat_service.py `build_chat_graph()`](ai-backend/app/services/chat_service.py)

```python
tools = build_chat_tools(request)
model_with_tools = model.bind_tools(tools)

...

async def call_model(state: GraphState) -> dict[str, list[BaseMessage]]:
    messages = [SystemMessage(content=SYSTEM_PROMPT), *state["messages"]]
    ...
    response = await model_with_tools.ainvoke(messages)
    return {"messages": [response]}

...

graph = StateGraph(GraphState)
graph.add_node("assistant", call_model)
graph.add_node("tools", ToolNode(tools))
graph.add_edge(START, "assistant")
graph.add_conditional_edges("assistant", tools_condition, {"tools": "tools", END: END})
graph.add_edge("tools", "assistant")
return graph.compile()
```

- **`bind_tools(tools)`:** Make tool definitions available during the model request; this is where the model gets their names, descriptions, and schemas.
- **`SystemMessage(...)`:** Add the project instructions to the model's conversation.
- **`ToolNode(tools)`:** Execute Python functions selected by the model.
- **`tools_condition`:** Route to `tools` when the last assistant message contains tool calls; otherwise route to `END`.
- **`add_edge("tools", "assistant")`:** After tool execution, give the result back to the model so it can continue or answer.

### E. Python gathers final response metadata

Source: [chat_service.py `answer_chat()` and `_tools_used()`](ai-backend/app/services/chat_service.py)

`answer_chat()` invokes the graph with history plus the latest user message, extracts the final assistant text, and returns a `ChatResponseData`. `_tools_used()` reads tool-call names from assistant messages; `_data_types()` reports the evidence labels present in the request context. The FastAPI route wraps this in a success envelope for Node.

## 7. Boundaries and things this project does not do

- The LLM does not execute Python, Node.js, or SQL.
- Python chat tools are local functions invoked by LangGraph; they are not calls to Python's separate `/api/v1/tools/...` HTTP routes.
- Python does not connect to MySQL in this chat architecture. Node owns database reads and sends a context snapshot to Python.
- Tools do not dynamically search the database or accept a batsman's name as an argument; each exposes the supplied category of evidence.
- There is no separate intent-classifier model before tool selection. The chat LLM receives the system prompt and tool definitions and produces tool calls or an answer.
- There is no vector database or embedding search in this tool loop.
- The project seed contains `DEMO` evidence. The model's prose is not proof that the data is real or that a fantasy selection is guaranteed.

