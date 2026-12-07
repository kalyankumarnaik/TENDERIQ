# TenderIQ — Discover Opportunities. Bid Smarter.

> **Disclaimer:** TenderIQ is an independent business assistance and procurement intelligence platform, not an official government procurement portal. Never imply government affiliation or guarantee tender eligibility or contract awards. Official tender notices on issuing authority portals always supersede summaries.

## Overview

TenderIQ is an end-to-end government tender discovery, procurement intelligence, and bid management monorepo featuring:

- **Frontend (`apps/web`):** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, TanStack Query, Recharts, Light/Dark themes, Command Palette (`Ctrl+K`).
- **Backend API (`apps/api`):** NestJS 11 modular monolith, REST (`/api/v1`) + Swagger/OpenAPI (`/api/docs`), Socket.IO WebSockets, Argon2id + JWT + Rotating Refresh Tokens + TOTP 2FA, Organization Tenant Isolation, RBAC.
- **Background Worker (`apps/worker`):** BullMQ + Redis async document extraction, reminders, and expiry alerts.
- **AI & RAG Microservice (`apps/ai-service`):** Python FastAPI service for PDF/DOCX/XLSX/OCR text extraction, requirement parsing, embeddings, prompt-injection isolation, and citation-grounded RAG Q&A.
- **Database (`database/`):** PostgreSQL + `pgvector` via Prisma ORM (`database/prisma/schema.prisma`).
- **Shared Packages & Integrations:** `packages/{types,validation,utils,config,ui}`, `integrations/{procurement-sources,payments,notifications,storage}`, `ml/{extraction,classification,embeddings,evaluation}`.

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.16.0`)
- **pnpm** `>= 9` (tested on `12.15.0`)
- **Python** `>= 3.11` (tested on `3.13.17`)
- **PostgreSQL 16+** with `pgvector` extension (or Docker Compose)
- **Redis 7+** (or Docker Compose)

---

## Quick Start (Local Development)

1. **Copy environment template:**
   ```bash
   cp .env.example .env
   ```
2. **Start PostgreSQL (pgvector), Redis, and MinIO via Docker:**
   ```bash
   docker compose up -d postgres redis minio
   ```
3. **Install dependencies and generate Prisma client:**
   ```bash
   pnpm install
   pnpm db:generate
   ```
4. **Run database migrations & seed clearly labeled demo data:**
   ```bash
   pnpm db:migrate
   pnpm db:seed
   ```
5. **Build shared packages:**
   ```bash
   pnpm --filter "./packages/*" --filter "./integrations/*" --filter "@tenderiq/database" build
   ```
6. **Start the Python AI Service (`apps/ai-service`):**
   ```bash
   cd apps/ai-service
   python -m venv .venv
   # Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
7. **Start API, Worker, and Web Frontend:**
   ```bash
   pnpm dev:api
   pnpm dev:worker
   pnpm dev:web
   ```
   - Web UI: `http://localhost:3000`
   - API: `http://localhost:4000/api/v1`
   - Swagger Docs: `http://localhost:4000/api/docs`
   - AI Service Health: `http://localhost:8000/health`

---

## Running Tests & Verification

```bash
# Backend Jest unit & security tests
pnpm --filter "@tenderiq/api" test

# Python FastAPI AI & RAG Pytest suite
apps/ai-service/.venv/Scripts/python -m pytest apps/ai-service/tests -v

# Full production builds
pnpm --filter "@tenderiq/api" build
pnpm --filter "@tenderiq/worker" build
pnpm --filter "@tenderiq/web" build
```

---

## Documentation Index

- [01-PRD.md](docs/01-PRD.md) — Product Requirements Document
- [02-SYSTEM_ARCHITECTURE.md](docs/02-SYSTEM_ARCHITECTURE.md) — System Architecture
- [03-DATABASE_SCHEMA.md](docs/03-DATABASE_SCHEMA.md) — Database Schema & ER Overview
- [04-AI_RAG_ARCHITECTURE.md](docs/04-AI_RAG_ARCHITECTURE.md) — AI & RAG Architecture
- [05-DATA_SOURCE_FEASIBILITY.md](docs/05-DATA_SOURCE_FEASIBILITY.md) — Data Source Feasibility Assessment
- [06-SECURITY_THREAT_MODEL.md](docs/06-SECURITY_THREAT_MODEL.md) — Security Threat Model
- [07-UI_DESIGN_SYSTEM.md](docs/07-UI_DESIGN_SYSTEM.md) — UI Design System
- [08-FEATURE_DEPENDENCY_MAP.md](docs/08-FEATURE_DEPENDENCY_MAP.md) — Feature Dependency Map
- [09-IMPLEMENTATION_BACKLOG.md](docs/09-IMPLEMENTATION_BACKLOG.md) — Prioritized Backlog
- [10-ACCEPTANCE_CRITERIA.md](docs/10-ACCEPTANCE_CRITERIA.md) — Acceptance Criteria
- [11-RISK_DEPENDENCY_REGISTER.md](docs/11-RISK_DEPENDENCY_REGISTER.md) — Risk & Dependency Register
- [12-API_DOCUMENTATION.md](docs/12-API_DOCUMENTATION.md) — REST & AI API Reference
- [13-DEPLOYMENT_OPERATIONS.md](docs/13-DEPLOYMENT_OPERATIONS.md) — Deployment, Backup & Recovery Guide
- [14-USER_ADMIN_GUIDE.md](docs/14-USER_ADMIN_GUIDE.md) — User, Consultant & Admin Guide
- [15-TESTING_AND_LIMITATIONS.md](docs/15-TESTING_AND_LIMITATIONS.md) — Testing, Troubleshooting & Known Limitations
- [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) — Phase-by-Phase Status Tracker
