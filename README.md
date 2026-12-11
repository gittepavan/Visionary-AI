# Visionary.ai — Enterprise Multi-Modal AI SaaS Platform

Visionary.ai is a full-stack AI productivity, RAG document intelligence, ML career prediction, explainable ATS resume analysis, static/AI code auditing, step-tracked workflow automation, and AI feedback & evaluation SaaS platform built with React 19, Vite 7, Tailwind CSS v4, Node.js, Express 5, Neon PostgreSQL (`pgvector`), Clerk Authentication, Google Gemini API, Cloudinary, and Python FastAPI + Scikit-learn.

---

## Architecture Overview

1. **My Workspace & Knowledge Library** (`/ai/workspace`): Project folders, PDF/DOCX/TXT ingestion (`pdf-parse` + `mammoth`), creations archival, and Cloudinary asset storage.
2. **Document Intelligence — Semantic RAG** (`/ai/documents`):
   - Per-page text chunking and vector embeddings (`gemini-embedding-001`, 768-dim) stored in Neon `pgvector` (`document_chunks` with HNSW index).
   - Cosine similarity retrieval with grounded excerpts, page citations, strict multi-tenant user isolation, and low-relevance abstention.
3. **Career Assistant & ML Career Predictor** (`/ai/career`):
   - Python FastAPI microservice (`ml-service/`) running a trained Scikit-learn `TfidfVectorizer` + `LogisticRegression` classifier (`career_model.joblib`) with stratified train/test metrics and 5-fold cross-validation.
   - Predicts top-3 career roles with calibrated probabilities, low-confidence handling, canonical skill gaps, Gemini 8-week roadmaps, interview prep, and prediction history (`career_predictions`).
4. **Explainable ATS Resume Analyzer** (`/ai/review-resume`):
   - Deterministic ATS scoring rubric, section quality audit, entity extraction, JD matching (`computeDeterministicJobMatch`), ML role suitability, Gemini suggestions, and structured PDF export.
5. **Developer Assistant — Static & AI Audit** (`/ai/quick-code`):
   - Preserves 7 Gemini developer modes plus **Code & Security Audit** combining programmatic ESLint v9 `Linter`, isolated Python AST security scanning (`pythonAstScanner.py`), cross-scanner deduplication, transparent scoring math, unit test generation (`executed: false`), non-destructive code fixes, and redacted history (`code_analyses`).
6. **AI Workflow Automation** (`/ai/workflows`):
   - 4 multi-step chained pipelines (`document-to-report`, `resume-to-learning-plan`, `code-review-to-tests`, `research-to-visual-content`) with step-level timing, partial failure state persistence, retry recovery (`POST /api/workflows/retry/:id`), and structured Final Execution Reports (`workflow_runs`).
7. **AI Feedback & Objective Evaluation System**:
   - Unified `AiFeedbackWidget` across RAG, Career ML, Resume Analyzer, QuickCode, Workflows, Article Writer, Summarizer, and Image Studio.
   - Separates subjective user ratings (`ai_feedback`) from deterministic objective quality & grounding scores (`ai_evaluations`).
8. **Dashboard, Usage Analytics & Admin Console** (`/ai`, `/ai/history`, `/ai/admin`):
   - Real PostgreSQL telemetry with date-window filters (7d / 30d / 90d / custom range), credit usage tracking, workflow reliability stats, server health (`/api/health`), and server-verified PII-redacted admin analytics (`adminAuth`).

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, Tailwind CSS v4, React Router 7, Lucide Icons, Clerk React, Axios, jsPDF |
| **Backend** | Node.js (v22), Express 5, Clerk Express, Multer, Express Rate Limit, ESLint programmatic API |
| **ML Microservice** | Python 3.13, FastAPI, Uvicorn, Scikit-learn, Pandas, Joblib, Pytest |
| **Database & Vector Store** | Neon Serverless PostgreSQL (`@neondatabase/serverless`) + `pgvector` (HNSW index) |
| **AI & Cloud Services** | Google Gemini API (`generateContent` & `gemini-embedding-001`), Cloudinary, Razorpay |

---

## Environment Variables Required (Names Only)

Never commit real secrets. Configure environment files based on `.env.example` templates:

- **Backend (`server/.env`)**:
  - `PORT` (default `3000`)
  - `NODE_ENV` (`development` | `production`)
  - `DATABASE_URL`
  - `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
  - `GEMINI_API_KEY`, `GEMINI_MODEL` (optional), `GEMINI_EMBEDDING_MODEL` (optional)
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (optional unless using Razorpay checkout)
  - `ADMIN_EMAIL` (comma-separated admin email allowlist)
  - `CORS_ORIGIN` (comma-separated allowed frontend origins in production)
  - `ML_SERVICE_URL` (default `http://127.0.0.1:8000`)
  - `ML_SERVICE_API_KEY` (shared internal token if configured between Express and FastAPI)
  - `ALLOW_PUBLIC_AI_FALLBACK` (`false` by default for privacy)
- **Frontend (`client/.env`)**:
  - `VITE_CLERK_PUBLISHABLE_KEY`
  - `VITE_BASE_URL` (e.g. `http://localhost:3000` locally or deployed backend URL)
- **ML Microservice (`ml-service/.env` optional)**:
  - `ML_SERVICE_API_KEY` (matching backend if enabled)

---

## Local Setup & Startup Commands

### 1. Install Dependencies
```bash
# Backend
cd server && npm install

# Frontend
cd ../client && npm install

# Python ML Microservice
cd ../ml-service && pip install -r requirements.txt
```

### 2. Database Migration & ML Model Training
```bash
# Apply Neon PostgreSQL & pgvector schema migrations
cd server && node scripts/migrateSchema.js

# Train & save the Scikit-learn ML Career Prediction model (if artifacts missing)
cd ../ml-service && python train_model.py
```

### 3. Start All Three Services
- **Python ML Service**:
  ```bash
  cd ml-service
  python -m uvicorn app:app --host 127.0.0.1 --port 8000
  ```
- **Node.js Backend**:
  ```bash
  cd server
  npm start
  ```
- **React Frontend**:
  ```bash
  cd client
  npm run dev -- --port 5173
  ```

---

## Automated Verification & Test Commands

Run from `server/`:
- `npm run test:rag` — Semantic RAG & pgvector retrieval suite
- `npm run test:ml` — Career ML service + Node integration suite
- `npm run test:resume` — Explainable Resume Analyzer & JD matcher suite
- `npm run test:dev` — Developer Assistant static ESLint/Python AST + AI suite
- `npm run test:workflows` — Workflow step tracking, failure recovery & retry suite
- `npm run test:feedback` — Feedback ownership, sanitization & evaluation suite
- `npm run test:analytics` — Phase 8/9 Analytics, Admin access control & `/api/health` suite
- `npm run test:integration` — Infrastructure connectivity smoke test

Run from `ml-service/`:
- `python -m pytest -v`

Run from `client/`:
- `npx eslint src`
- `npm run build`

---

## Deployment Notes
- **Frontend (Vercel)**: `client/vercel.json` configures SPA rewrites (`/(.*) -> /`) so direct React Router refreshes on `/ai/*` resolve cleanly. Set `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_BASE_URL`.
- **Backend (Render / Node host)**: Start command `node server.js` in `server/`, set `NODE_ENV=production`, `CORS_ORIGIN`, `DATABASE_URL`, Clerk, Gemini, Cloudinary, and `ML_SERVICE_URL`. Monitor readiness via `GET /api/health`.
- **ML Microservice**: Start command `uvicorn app:app --host 0.0.0.0 --port $PORT` in `ml-service/`. Ensure `artifacts/career_model.joblib` is built or included at deploy time.
