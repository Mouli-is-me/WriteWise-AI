# WriteWise AI

**Write Better. Speak Confidently. Communicate Intelligently.**

WriteWise AI is an intelligent, user-controlled English writing and communication agent built with FastAPI, SQLAlchemy, Groq, React, TypeScript, Tailwind CSS v4, shadcn/ui, and Tiptap.

## Architecture

- **Backend (`backend/`)**: FastAPI + Pydantic + SQLAlchemy (SQLite for dev, PostgreSQL-compatible) + JWT auth + 10 independent writing/learning tools + single central `WriteWiseAgent` orchestrator (`Intent -> Plan -> Bounded Execution -> Quality Evaluation`) + SSE streaming.
- **Frontend (`frontend/`)**: React + Vite + TypeScript + Tailwind CSS v4 + shadcn/ui + Tiptap rich-text editor + Zustand + Recharts.

## Setup

### 1. Environment Variables
Copy `.env.example` to `backend/.env` and set your `GROQ_API_KEY` and `JWT_SECRET_KEY`:

```bash
cp .env.example backend/.env
```

### 2. Backend

```bash
cd backend
uv venv .venv
.venv\Scripts\activate
uv pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

### 4. Run Tests

```bash
cd backend
.venv\Scripts\pytest.exe -v
```
