# ClearFlow — Personal Finance App

A self-hosted personal finance tracker with PDF statement import, automatic transfer detection, and cash flow forecasting.

## Architecture

```
clearflow/
├── backend/          # FastAPI + SQLAlchemy + PostgreSQL
│   ├── app/
│   │   ├── main.py          # FastAPI app entry
│   │   ├── config.py        # Settings via env vars
│   │   ├── database.py      # Async SQLAlchemy engine
│   │   ├── models.py        # ORM models
│   │   ├── schemas.py       # Pydantic schemas
│   │   ├── routers/         # API route handlers
│   │   └── services/        # Business logic
│   ├── alembic/             # DB migrations
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/         # React + TypeScript + Vite
│   ├── src/
│   │   ├── App.tsx
│   │   ├── api/client.ts    # API client
│   │   ├── components/      # Shared UI components
│   │   ├── pages/           # View components
│   │   └── types.ts         # TypeScript interfaces
│   ├── package.json
│   └── vite.config.ts
└── docker-compose.yml
```

## Quick Start (Docker — recommended)

### Prerequisites
- Docker Desktop

### Run everything

```bash
docker compose up -d
```

App is at `http://localhost:5173`, API at `http://localhost:8000/docs`.

## Quick Start (Local Dev)

### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 16 (or use Docker Compose)
- **Windows only:** [Visual C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the "Desktop development with C++" workload (required to compile `asyncpg` and `pydantic-core`)

### 1. Start the database

```bash
docker compose up -d db
```

### 2. Start the backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Linux/macOS
# .venv\Scripts\activate                             # Windows
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

App is at `http://localhost:5173`, API at `http://localhost:8000/docs`.

## Railway Deployment

1. Create a Railway project with a PostgreSQL plugin.
2. Add two services pointing to `/backend` and `/frontend`.
3. Set `DATABASE_URL` on the backend service (Railway injects this from the PG plugin).
4. Deploy.

## Phase Status

- [x] Phase 1: Foundation — Accounts, transactions, net wealth, deploy
- [ ] Phase 2: PDF statement import + auto-categorization
- [ ] Phase 3: Transfer detection
- [ ] Phase 4: Cash flow + CC date attribution
- [ ] Phase 5: Forecasting
- [ ] Phase 6: Polish & QoL
