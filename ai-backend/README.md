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

## Test

```powershell
cd ai-backend
pytest -q
```
