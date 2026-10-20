# Visionary.ai — Intelligent AI SaaS Productivity Platform

Visionary.ai is an all-in-one AI productivity, document intelligence, development, career accelerator, creative studio, and multi-step workflow automation SaaS platform built on React 19, Vite, Tailwind CSS v4, Node.js, Express, Neon PostgreSQL, Clerk Authentication, Google Gemini AI, and Cloudinary.

---

## 🚀 Architectural Overview

Visionary.ai provides 8 unified core modules operating over a shared relational workspace, knowledge library, and workflow execution engine:

1. **Module 1 — My Workspace & Knowledge Library** (`/ai/workspace`)
   - Category-based project management (Personal, Development, Research, Job Prep, Business, College).
   - Knowledge file repository supporting PDF, DOCX, TXT with automated text extraction.
   - Creations library with favorite toggles, project assignments, and markdown/image archival.

2. **Module 2 — AI Document Intelligence** (`/ai/documents`)
   - Grounded Q&A document chat with real-time text chunk retrieval and citation excerpts.
   - Executive document summarizer.
   - Side-by-side comparative document analysis.
   - Structured insights extraction (Key Points, Deadlines, Action Items, FAQs).

3. **Module 3 — AI Research & Writing** (`/ai/write-article`)
   - Configurable modes: Full Article, Analytical Report, Rewrite & Polish, Expand, Shorten.
   - Tone selection: Professional, Technical, Academic, Persuasive, Formal, Friendly.
   - Rich Markdown preview with word counts, reading time, and direct PDF/Markdown exports.

4. **Module 4 — AI Developer Assistant** (`/ai/quick-code`)
   - 7 distinct operational modes: Code Generator, Code Explainer, Bug Debugger & Fixer, Refactor, Unit Test Generator, Pull Request Security Auditor, and REST API Scenario Generator.
   - Multi-language support: JavaScript, TypeScript, Python, Java, C++, Go, SQL, HTML/CSS, Rust.
   - Dark syntax-highlighted terminal interface with line numbers, copy, and file download.

5. **Module 5 — AI Career Assistant** (`/ai/career`)
   - PDF Resume Analyzer with automated ATS score, key strengths, weaknesses, and bullet rewrites.
   - Job Description Matcher with side-by-side skill gap comparison and percentage score.
   - Accelerated Learning Roadmap with 3-phase weekly objectives, milestone projects, and checklists.
   - Technical & Scenario Interview Preparation with question generator and answer evaluator.
   - Private Job Application Tracker with pipeline stages (Interested, Applied, Interview, Offer, Rejected).

6. **Module 6 — AI Creative Studio** (`/ai/creative-studio`)
   - High-fidelity generative image synthesizer with 8 artistic presets (Realistic, 8K Cinematic, Cyberpunk, Ghibli, Anime, 3D, Fantasy, Portrait).
   - Automated transparent background removal cutout pipeline.
   - Generative object inpainting and erasure.
   - Instant 1-click publishing to the public Community Showcase.

7. **Module 7 — AI Workflow Automation** (`/ai/workflows`)
   - Step-based execution engine with live pipeline tracking:
     - **Workflow A**: Document to Report Pipeline.
     - **Workflow B**: Resume to Learning Plan.
     - **Workflow C**: Code Review to Unit Tests Suite.
     - **Workflow D**: Research Topic to Visual Asset Pipeline.
   - Execution run history with audit logs and output archival.

8. **Module 8 — Usage Analytics & History** (`/ai/history`)
   - Unified operational audit log across all modules, filterable by date, module, and status.
   - Real-time workspace analytics and JSON archive export.

9. **Supporting Modules**:
   - **Community Showcase** (`/ai/community`): Explore public creations, like, search, and filter.
   - **Platform Settings** (`/ai/settings`): Profile management, preferences, and connected services health.
   - **Admin Dashboard** (`/ai/admin`): Server-verified administrator telemetry, registered user directory, and platform metrics.
   - **Pricing & Plans** (`/ai/pricing`): Free vs Pro plan limits enforced server-side.

---

## 🛠️ Technology Stack

| Tier | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 7, Tailwind CSS v4, Lucide React, React Router 7, SweetAlert2 |
| **Backend** | Node.js (v22), Express.js 5, Nodemon, Multer, Axios |
| **Database** | Neon Serverless PostgreSQL (`@neondatabase/serverless`) |
| **Authentication** | Clerk Authentication & Session Security (`@clerk/clerk-react`, `@clerk/express`) |
| **AI Models** | Google Gemini API (gemini-3.5-flash / gemini-2.5-flash fallback pipeline) |
| **Media Storage** | Cloudinary CDN Media Storage & Image Transformation API |

---

## 📦 Setup & Installation

### 1. Prerequisites
- Node.js v18+ or v20+ / v22+
- Neon PostgreSQL database instance
- Clerk application keys
- Google Gemini API key
- Cloudinary credentials

### 2. Backend Configuration
Create `server/.env` with the following template:

```env
PORT=3000

# Neon Database URL
DATABASE_URL=postgresql://[user]:[password]@[host]/[database]?sslmode=require

# Clerk Backend
CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Google Gemini API
GEMINI_API_KEY=AIzaSy...

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Clipdrop (Optional)
CLIPDROP_API_KEY=
```

### 3. Frontend Configuration
Create `client/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_BASE_URL=http://localhost:3000
```

### 4. Database Schema Migration
Run the automated schema migration to verify all 8 relational tables and indexes:

```bash
cd server
npm run init-db
node -r dotenv/config scripts/migrateSchema.js
```

### 5. Running the Application
Start the backend server:
```bash
cd server
npm run server
```

In a second terminal, start the frontend client:
```bash
cd client
npm run dev
```

Open `http://localhost:5173/` in your browser.

---

## 🧪 Automated Integration Testing
To run the automated integration suite testing database connectivity, table schemas, Clerk identity, Cloudinary, Gemini generation, and module workflows:

```bash
cd server
npm run test:integration
```

All 10 test suites pass with 0 failures.
