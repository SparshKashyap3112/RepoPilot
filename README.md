# RepoPilot

> Autonomous Software Engineering & Repository Intelligence Platform

RepoPilot is an enterprise-grade AI software engineering platform engineered to ingest, index, understand, debug, review, test, document, and analyze complex codebases.

---

## 🏛️ Architecture Overview

```mermaid
flowchart TD
    subgraph UI ["Presentation Layer (React 19 + TypeScript + Vite)"]
        Client["RepoPilot UI (Port 5173)\\n• Dashboard & Repository Manager\\n• Intel & RAG Explorer\\n• AI Code Review & Safe Patch Studio\\n• Autonomous Agentic AI Dashboard\\n• Testing & Documentation Studio\\n• Engineering Analytics & Architecture"]
    end

    subgraph API ["Gateway & Proxy Layer (Node.js Express 5 + TypeScript)"]
        Express["Express REST API (Port 5000)\\n• /api/repositories\\n• /api/chat\\n• /api/review\\n• /api/agents\\n• /api/testing\\n• /api/documentation\\n• /api/analytics"]
    end

    subgraph AI ["Intelligence Core (Python FastAPI + LangChain + ChromaDB)"]
        FastAPI["FastAPI AI Engine (Port 8000)"]
        Orchestrator["Multi-Agent Orchestrator\\n• PlannerAgent\\n• ResearchAgent\\n• CodingAgent\\n• ReviewerAgent"]
        Approval["Approval & Safety Subsystem\\n• ApprovalManager\\n• SafePatchExecutor (Human-in-the-Loop)"]
        TestingDocs["Testing & Docs Intelligence\\n• TestGenerationAgent\\n• TestExecutionAgent (Allowlisted Sandbox)\\n• TestAnalysisAgent\\n• DocumentationAgent (Mermaid + Docs)"]
        Analytics["Engineering Analytics Suite\\n• RepositoryHealthAnalyzer\\n• TechnicalDebtAnalyzer\\n• DependencyAnalyzer\\n• ArchitectureAnalyzer\\n• RecommendationAgent"]
    end

    subgraph DATA ["Storage & Vector Persistence"]
        Chroma["ChromaDB Vector Store\\n(sentence-transformers/all-MiniLM-L6-v2)"]
        Disk["Filesystem Storage\\n(Repository source, metadata, backups)"]
    end

    Client -->|REST API| Express
    Express -->|Proxies / Enriches| FastAPI
    FastAPI --> Orchestrator
    FastAPI --> Approval
    FastAPI --> TestingDocs
    FastAPI --> Analytics
    Orchestrator --> Chroma
    Orchestrator --> Disk
    Approval --> Disk
    TestingDocs --> Disk
    Analytics --> Disk
```

---

## 🚀 Completed Engineering Phases

| Phase | Subsystem | Status | Highlights |
| :--- | :--- | :--- | :--- |
| **Phase 1** | **Repository Management & Ingestion** | ✅ Complete | Repo upload, scanning, chunking, persistent metadata storage |
| **Phase 2** | **Code Intelligence & Hybrid RAG** | ✅ Complete | ChromaDB vector search, BM25 keyword matching, contextual question answering |
| **Phase 3** | **AI Debugger** | ✅ Complete | Stack trace root-cause diagnosis, repository-aware remediation |
| **Phase 4** | **AI Code Review & Safe Patch Generation** | ✅ Complete | AST diff analysis, risk scoring, preview, validation, human approval, rollback |
| **Phase 5** | **Agentic AI & Autonomous Engineering** | ✅ Complete | BaseAgent, MultiAgentOrchestrator, Planner, Research, Coding, Reviewer, Human Approval |
| **Phase 6** | **Testing & Documentation Intelligence** | ✅ Complete | Test generation, sandboxed test execution, failure analysis, automated Markdown & Mermaid docs |
| **Phase 7** | **Advanced Engineering & Analytics** | ✅ Complete | Health scoring (0-100, Grade A-F), Technical debt analysis, Dependency intelligence, Architecture mapping, Priority recommendations |

---

## 🛠️ Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, DiffViewer
- **Backend:** Node.js, Express 5, TypeScript, tsx
- **AI Microservice:** Python 3.11+, FastAPI, Uvicorn, LangChain, ChromaDB
- **Embeddings:** HuggingFace `sentence-transformers/all-MiniLM-L6-v2` (100% local, no paid APIs)
- **LLM Reasoning:** Groq API (`openai/gpt-oss-20b`) with robust offline fallbacks

---

## ⚡ Quick Start

### 1. Start Python AI Microservice (Port 8000)

```powershell
$env:PYTHONPATH="ai-service"
& "ai-service\.venv\Scripts\python.exe" -m uvicorn api:app --host 127.0.0.1 --port 8000
```

### 2. Start Node.js Express Backend (Port 5000)

```bash
cd backend
npm install
npm run dev
```

### 3. Start React Frontend (Port 5173)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 📡 REST API Directory

### Repositories & Ingestion
- `POST /api/repositories` — Register new repository
- `GET /api/repositories` — List all repositories
- `GET /api/repositories/:id` — Get repository metadata & index status
- `POST /api/repositories/:id/index` — Trigger vector embedding & chunking

### Code Review & Patch Studio (Phase 4)
- `POST /api/review` — Review git diff with AI scoring
- `POST /api/review/score` — Score findings by priority (P0-P3)
- `POST /api/review/patch` — Generate proposed patch
- `POST /api/review/validate` — Validate patch syntax & target integrity
- `POST /api/review/apply` — Apply patch (Requires user approval)
- `POST /api/review/rollback` — Revert file using backup hash

### Autonomous Agentic AI (Phase 5)
- `POST /api/agents/run` — Trigger multi-agent autonomous engineering workflow
- `GET /api/agents/:repoId/tasks` — List all tasks for repository
- `GET /api/agents/:repoId/tasks/:taskId` — Get real-time task status & agent logs
- `GET /api/agents/:repoId/approvals/:approvalId` — Retrieve proposal & review details
- `POST /api/agents/:repoId/approvals/:approvalId/approve` — Approve change
- `POST /api/agents/:repoId/approvals/:approvalId/reject` — Reject change
- `POST /api/agents/:repoId/approvals/:approvalId/execute` — Execute approved changes

### Testing & Documentation Intelligence (Phase 6)
- `POST /api/testing/run` — Execute tests in sandboxed environment & diagnose failures
- `POST /api/testing/generate` — Auto-generate framework-compliant test cases
- `POST /api/documentation/generate` — Generate technical documentation & Mermaid diagrams

### Engineering Analytics & Architecture (Phase 7)
- `POST /api/analytics/health` — Overall health score, grade (A-F), and metric distributions
- `POST /api/analytics/tech-debt` — Code smells, maintainability index, and estimated remediation hours
- `POST /api/analytics/dependencies` — Dependency inventory, version pinning, and hygiene score
- `POST /api/analytics/architecture` — Topological layer detection, entrypoints, and Mermaid flowchart
- `POST /api/analytics/recommendations` — Prioritized action items (P0-P3) with fix snippets
- `POST /api/analytics/full` — Composite full-spectrum repository audit

---

## 🧪 Verification & Test Suites

RepoPilot features end-to-end integration test suites across every phase:

```bash
# Phase 5 E2E Tests (Agentic AI workflow & approval proxies)
node backend/test_phase5_e2e.cjs

# Phase 6 E2E Tests (Sandboxed test execution, test generation, and documentation)
node backend/test_phase6_e2e.cjs

# Phase 7 E2E Tests (Health, technical debt, dependencies, architecture, recommendations)
node backend/test_phase7_e2e.cjs

# Python Unit Test Suites
$env:PYTHONPATH="ai-service"
& "ai-service\.venv\Scripts\python.exe" -m unittest discover -s "ai-service/agents" -p "test_*.py"

# Frontend Typecheck & Build
npm --prefix frontend run build

# Backend Typecheck & Build
npm --prefix backend run build
```

---

## 🔒 Security & Safe Execution Safeguards

- **Strict Path Traversal Protection:** Absolute paths and `..` traversal sequences are rejected across all endpoints.
- **Human Approval Gate:** Code modifications are never applied automatically; explicit user approval is required before patch execution.
- **Sandboxed Test Runner:** Only allowlisted test executables (`pytest`, `python`, `npm`, `node`) are permitted with `shell=False` to prevent command injection.
- **Atomic Backups & Rollback:** Every patch application creates an MD5-verified backup file allowing instant rollback.

---

## ☁️ Deploying to Render

RepoPilot ships with a unified production `Dockerfile`, `start-render.sh`, and `render.yaml` Blueprint that bundles the Express API gateway, built React SPA, and internal Python FastAPI AI engine in one container so repository storage and ChromaDB vector indices share disk access safely.

### 1. Blueprint Deployment (Recommended)
1. Push the repository to GitHub.
2. In the Render Dashboard, choose **New + → Blueprint** and connect the repository (Render automatically reads [`render.yaml`](render.yaml)).
3. Configure the prompted secret environment variables:
   - `GROQ_API_KEY` *(required for AI chat, review, agents, and analytics)*
   - `GITHUB_TOKEN` *(optional, avoids GitHub API rate limits when importing repositories)*
   - `HUGGINGFACE_ACCESS_TOKEN` *(optional)*
4. Deploy. Render runs `GET /api/health` on port `5000` (or `$PORT`) and serves the full application at your `.onrender.com` URL.

> **Note:** On Render Free plans without persistent disks (`disk:` requires a paid plan), remove or comment out the `disk` block and switch `STORAGE_PATH`, `AI_DATA_PATH`, and `HF_HOME` to `/app/backend/storage`, `/app/ai-service/data`, and `/app/ai-service/data/.hf_cache` for ephemeral testing. Because SentenceTransformer embeddings + ChromaDB require ~1.5–2 GB RAM, a **Standard (2 GB RAM)** Render instance or higher is recommended.
