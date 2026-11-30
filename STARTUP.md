# Start Dream11 Genie

Start MySQL first, then run each application in its own PowerShell terminal. Keep all
three terminals open while using the app.

## One-time setup

Prerequisites: MySQL, Node.js/npm, and Python 3.13.

1. Create and seed the `dream11_genie` database by running
   `database\dream11_genie.sql` in MySQL Workbench, or from PowerShell:

   ```powershell
   Get-Content -Raw "database\dream11_genie.sql" | mysql -u root -p
   ```

2. Ensure `backend\.env` exists and configure the database settings and service URLs. The expected
   variable names are shown in `backend\.env.example`:
   `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `PORT`,
   `FRONTEND_URL`, and `PYTHON_AI_BASE_URL`.

3. Ensure `ai-backend\.env` exists. Set `AI_PROVIDER` to `groq`, `gemini`, or `ollama`,
   then configure that provider's API key and, optionally, model name. Copy
   `ai-backend\.env.example` as a starting point. Keep real credentials in
   `.env` files only; do not put them in `.env.example` or commit them.

4. Install dependencies once:

   ```powershell
   Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\backend"
   npm install

   Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\frontend"
   npm install

   Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\ai-backend"
   if (!(Test-Path .venv)) { py -3.13 -m venv .venv }
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

## Start the app

Open three PowerShell terminals and run one command block in each.

**Terminal 1 — Python AI service**

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\ai-backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — Node.js API**

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\backend"
npm start
```

**Terminal 3 — Angular frontend**

```powershell
Set-Location "C:\Users\HP\Desktop\Agentic AI Bootcamp\Project1-Dream11\frontend"
npm start
```

Open <http://localhost:4200>. The API listens on port `3000`, and the Python
service listens on port `8000`.

## Check services

- Python health: <http://localhost:8000/api/v1/health>
- Python API docs: <http://localhost:8000/docs>
- Node.js match API: <http://localhost:3000/api/matches>

If chat reports that the model is not configured, check that `AI_PROVIDER` and
the selected provider's API key are set in `ai-backend\.env`, then restart the
Python service. For Groq use `GROQ_API_KEY` and optionally `GROQ_MODEL`; for
Gemini use `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. If the app cannot load
match data, check that MySQL is running and the values in `backend\.env` are correct.
For Ollama, verify the local Ollama service is running and `OLLAMA_MODEL` (default
`qwen2.5:3b`) is installed.

To shut down a service, focus its terminal and press `Ctrl+C`.
