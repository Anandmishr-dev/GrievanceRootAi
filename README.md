# GrievanceRoot AI

**GrievanceRoot AI** is a full-stack, bilingual (**English + हिन्दी**) civic grievance intelligence platform for citizens and municipal officials. It collects citizen complaints, classifies them with transparent AI logic, distinguishes **same-citizen repeat submissions** from **independent citizen corroboration**, clusters geographic hotspots across Bhopal on an interactive OpenStreetMap map, ranks issues with an explained 100-point priority score, and generates **unverified root-cause hypotheses** with field verification steps.

> **Evaluation / Demo Mode:** Publicly accessible without mandatory login. Pre-seeded with **42 clearly labelled synthetic Bhopal demo complaints** across 12 localities so evaluators can test the entire workflow immediately.

---

## Tech Stack

- **Frontend:** React 18 + Vite + Tailwind CSS + Recharts + Leaflet (OpenStreetMap)
- **Backend:** Python FastAPI + SQLAlchemy 2.0 + Pydantic v2
- **Database:** SQLite (local development) / PostgreSQL via Supabase (production)
- **Zero Paid APIs:** All NLP classification, Hindi/English concept expansion, TF-IDF semantic similarity, clustering, and priority scoring run locally in Python with no paid API keys required.

---

## Folder Structure

```text
GrievanceRoot-AI/
├── .env.example
├── .gitignore
├── render.yaml
├── README.md
├── backend/
│   ├── requirements.txt
│   ├── supabase/
│   │   └── schema.sql
│   ├── tests/
│   │   └── test_workflow.py
│   └── app/
│       ├── __init__.py
│       ├── ai_engine.py       # Classification, bilingual similarity, clustering, priority & root-cause hypotheses
│       ├── config.py          # Environment config (SQLite / Supabase PostgreSQL, CORS)
│       ├── database.py        # SQLAlchemy engine & session setup
│       ├── evidence.py        # Clearly labelled synthetic demo evidence + optional live RSS hook
│       ├── locations.py       # Bhopal locality coordinates & Hindi/English aliases
│       ├── main.py            # FastAPI REST endpoints + /health
│       ├── models.py          # Complaint & ComplaintStatusLog SQLAlchemy models
│       ├── schemas.py         # Pydantic request/response schemas
│       └── seed.py            # 42 synthetic Bhopal demo complaints
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vercel.json
    ├── vite.config.js
    └── src/
        ├── api.js
        ├── App.jsx
        ├── i18n.js
        ├── index.css
        ├── main.jsx
        ├── components/
        │   ├── BhopalMap.jsx
        │   ├── Navbar.jsx
        │   ├── PriorityBadge.jsx
        │   └── StatusBadge.jsx
        └── pages/
            ├── AdminDashboardPage.jsx
            ├── ClusterDetailPage.jsx
            ├── ComplaintDetailPage.jsx
            ├── LandingPage.jsx
            ├── SubmitComplaintPage.jsx
            └── TrackComplaintPage.jsx
```

---

## Local Setup & Run Instructions

### 1. Backend (FastAPI + SQLite)

```bash
cd GrievanceRoot-AI/backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Backend API runs at `http://localhost:8000`
- Health check: `http://localhost:8000/health`
- Interactive API docs: `http://localhost:8000/docs`

Run automated workflow tests:

```bash
cd GrievanceRoot-AI/backend
pytest -v
```

### 2. Frontend (React + Vite + Tailwind)

Requires **Node.js 18+** and **npm**:

```bash
cd GrievanceRoot-AI/frontend
npm install
npm run dev
```

- Frontend runs at `http://localhost:5173`
- To point to a custom backend URL locally, create `frontend/.env`:
  ```env
  VITE_API_BASE_URL=http://localhost:8000
  ```

---

## Deployment Architecture (GitHub + Vercel + Render + Supabase)

### Step A — Database on Supabase (PostgreSQL)
1. Create a free Supabase project and copy the **Connection Pooler / PostgreSQL URI** (`postgresql://postgres.<ref>:<password>@...`).
2. Optionally run `backend/supabase/schema.sql` in the Supabase SQL Editor (the FastAPI app also creates tables automatically via SQLAlchemy on startup).
3. Never commit your database password to GitHub.

### Step B — Backend on Render
- **Root Directory:** `GrievanceRoot-AI/backend` (or `backend` if `GrievanceRoot-AI` is the repo root)
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`
- **Environment Variables:**
  - `DATABASE_URL` = your Supabase PostgreSQL URI
  - `CORS_ORIGINS` = `https://your-frontend.vercel.app`
  - `SEED_DEMO_DATA` = `true`
  - `ENABLE_LIVE_EVIDENCE` = `false`

### Step C — Frontend on Vercel
- **Root Directory:** `GrievanceRoot-AI/frontend` (or `frontend`)
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_BASE_URL` = `https://your-render-backend.onrender.com` (no trailing slash)

---

## Key AI & Integrity Principles
- **No Unverified Claims as Fact:** All root-cause cards are explicitly labelled *Unverified AI Hypothesis* and include field inspection steps.
- **Duplicate Fairness:** Same-citizen repeat reports (`citizen_hash`) are separated from independent citizen corroborations so priority rankings cannot be gamed by spam.
- **Synthetic Evidence Transparency:** When external news APIs are disabled, evidence entries are clearly tagged *Synthetic Demo Data* with no fabricated real-world URLs.
