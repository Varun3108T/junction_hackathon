# PartMesh MIDC

Hyperlocal industrial spare-part discovery, OCR/spreadsheet ingestion, semantic & fuzzy part matching, and peer-to-peer emergency escrow voucher platform for industrial clusters (**MIDC Hingna**, **Butibori MIDC**, and **MIHAN**, Nagpur).

## Architecture Overview

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Ingestion Engine** | Tesseract OCR, OpenCV, `pandas`, `python-docx` | Digitizes paper stock registers, invoice photos, Excel/CSV sheets, and DOCX lists |
| **Normalization & Matching** | Regex Normalizer, RapidFuzz, `sentence-transformers` (`all-MiniLM-L6-v2`) | Canonicalizes messy part strings and runs hybrid lexical + 384-dim semantic matching |
| **Backend API** | FastAPI, SQLAlchemy, Pydantic v2 | Multi-tenant factory registry, inventory ingestion, geospatial search, and emergency voucher workflows |
| **Database** | PostgreSQL 16 + PostGIS + `pgvector` | Geospatial proximity queries (`ST_DWithin` in km) and HNSW vector similarity search |

## Project Structure

```text
partmesh-midc/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entrypoint & health checks
│   │   ├── config.py                # Environment configuration
│   │   ├── database.py              # SQLAlchemy engine & session dependency
│   │   ├── models.py                # ORM models (Factory, InventoryItem, EmergencyRequisition)
│   │   ├── schemas.py               # Pydantic request/response contracts
│   │   ├── routers/
│   │   │   ├── factories.py         # Factory registration & lookup
│   │   │   ├── inventory.py         # Manual, Excel/CSV, OCR ingestion & hybrid search
│   │   │   └── requisitions.py      # CRITICAL_LINE_STOP voucher & fulfillment lifecycle
│   │   └── services/
│   │       ├── normalizer.py        # Regex pre-cleaning & canonical field extraction
│   │       ├── ocr_service.py       # OpenCV + Tesseract OCR & spreadsheet/DOCX parsing
│   │       ├── matching_service.py  # PostGIS + pgvector + RapidFuzz hybrid matcher
│   │       └── voucher_service.py   # Atomic reservation & escrow voucher state machine
│   ├── tests/
│   │   └── test_normalizer.py
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
├── db/
│   ├── Dockerfile                   # PostgreSQL 16 with PostGIS + pgvector
│   ├── schema.sql                   # Tables, constraints, GIST & HNSW indexes
│   └── seed.sql                     # Nagpur MIDC Hingna / Butibori / MIHAN seed data
└── docker-compose.yml
```

## Quick Start

### Option 1: Docker Compose (Recommended)
Starts PostgreSQL (PostGIS + pgvector) with schema & Nagpur seed data, plus the FastAPI backend on port `8001`:

```bash
docker compose up --build
```

API docs will be available at: http://localhost:8001/docs

### Option 2: Local Python Environment

1. **System dependencies (Linux / macOS / Windows):**
   - Install **Tesseract OCR** (`sudo apt-get install -y tesseract-ocr libtesseract-dev` on Ubuntu, or install from UB-Mannheim on Windows and add to `PATH`).
   - Run PostgreSQL 16 with `postgis` and `vector` extensions (or start just the DB via `docker compose up -d db`).

2. **Setup virtualenv & install dependencies:**
   ```bash
   cd backend
   python -m venv venv
   # Linux/macOS: source venv/bin/activate
   # Windows PowerShell: .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   cp .env.example .env
   ```

3. **Run FastAPI:**
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
   ```

## Cloud Deployment (Option A — Docker Backend + Supabase Postgres)

Because the backend runs local **Tesseract OCR**, **OpenCV**, and **Sentence-Transformers (`all-MiniLM-L6-v2`)**, deploy the backend as a Docker container on **Render** or **Railway**, and host PostgreSQL (`postgis` + `vector`) on **Supabase** (deploy the React frontend separately on Vercel).

### 1. Database Setup (Supabase)
1. Create a new Supabase project and open **SQL Editor**.
2. Run [`db/schema.sql`](db/schema.sql) followed by [`db/seed.sql`](db/seed.sql).
3. Copy your **Session Pooler / Direct Postgres Connection String** (make sure `?sslmode=require` is included).

### 2. Backend Deployment (Render Blueprint — 1-Click)
1. In Render, click **New + → Blueprint** and connect `Varun3108T/partmesh-midc`.
2. Render automatically reads [`render.yaml`](render.yaml) (which builds `backend/Dockerfile` using CPU-only PyTorch and pre-caches `all-MiniLM-L6-v2`).
3. Set the `DATABASE_URL` environment variable to your Supabase Postgres URI and deploy.
4. Once live, verify `GET https://<your-render-url>/health` returns `"database_connected": true`, and open `https://<your-render-url>/docs`.

*(If using **Railway** instead of Render, set Root Directory to `backend`; Railway will automatically use `backend/railway.toml` and `backend/Dockerfile`.)*

### 3. Backfill Seed Embeddings (Run Once)
From Render Shell (or locally with `DATABASE_URL` pointed at Supabase):
```bash
python -m scripts.backfill_embeddings
```

## Core API Endpoints (`/api/v1`)

- `GET /health` — Service & database connectivity check
- `POST /api/v1/factories` — Register an industrial facility with GPS coordinates
- `GET /api/v1/factories` — List registered factories (optional zone filter)
- `POST /api/v1/inventory/manual` — Add a normalized & embedded spare part manually
- `POST /api/v1/inventory/upload-spreadsheet` — Bulk ingest Excel (`.xlsx`) or `.csv` stock registers
- `POST /api/v1/inventory/upload-ocr` — Digitize a paper ledger/invoice photo via OpenCV + Tesseract OCR
- `POST /api/v1/inventory/search` — Hybrid geospatial (km radius) + semantic + fuzzy part search
- `POST /api/v1/requisitions` — Trigger `CRITICAL_LINE_STOP` emergency requisition & issue digital escrow voucher
- `PATCH /api/v1/requisitions/{id}/status` — Advance fulfillment (`APPROVED` → `DISPATCHED` → `FULFILLED` / `CANCELLED`)
