# TenderIQ — System Architecture

## 1. Architectural Pattern: Modular Monolith + Dedicated AI & Worker Services

TenderIQ adopts a **modular monolith** for core business APIs (`apps/api`), paired with a dedicated **Python FastAPI AI/ML microservice** (`apps/ai-service`), a **BullMQ background worker** (`apps/worker`), and a **Next.js App Router frontend** (`apps/web`). This avoids premature microservice sprawl while isolating CPU/ML-heavy document parsing, OCR, embeddings, and LLM orchestration in Python.

```mermaid
flowchart TB
    User["Browser / API Client"] --> Web["Next.js Web App (apps/web)"]
    User --> API["NestJS API Modular Monolith (apps/api)"]
    Web --> API

    API --> PG["PostgreSQL 18 + pgvector"]
    API --> Redis["Redis (Cache, Rate Limit, BullMQ)"]
    API --> S3["S3-Compatible Object Storage (MinIO/S3)"]
    API --> AI["FastAPI AI Service (apps/ai-service)"]

    Worker["BullMQ Worker (apps/worker)"] --> Redis
    Worker --> PG
    Worker --> S3
    Worker --> AI
    Worker --> Ext["External Integrations (Razorpay, SMTP, Authorized Sources)"]
    AI --> PG
```

---

## 2. Monorepo Structure

```text
tenderiq/
├── apps/
│   ├── web/          # Next.js 15 App Router, React, TypeScript, Tailwind, Shadcn/UI
│   ├── api/          # NestJS 11 REST + WebSocket API, Swagger/OpenAPI, Prisma
│   ├── ai-service/   # Python FastAPI service (OCR, Extraction, RAG, Embeddings)
│   └── worker/       # Node.js BullMQ workers (Ingestion, Sync, Reminders, Reports)
├── packages/
│   ├── ui/           # Shared UI design system primitives & tokens
│   ├── types/        # Shared TypeScript interfaces, enums, DTO contracts
│   ├── validation/   # Shared Zod validation schemas
│   ├── config/       # Shared ESLint/TypeScript/Env configuration
│   └── utils/        # Currency, date/timezone, formatting, sanitization helpers
├── integrations/
│   ├── procurement-sources/  # Modular Source Adapters (CSV, Manual, Authorized API)
│   ├── payments/             # Razorpay provider interface + webhook signature verifier
│   ├── notifications/        # Email (SMTP), In-App, Webhook dispatchers
│   └── storage/              # S3-compatible signed URL & private object storage client
├── ml/
│   ├── extraction/   # PDF/DOCX/XLSX/OCR text & table extractors
│   ├── classification/# Procurement category classifier & NER helpers
│   ├── embeddings/   # Sentence-transformer / pluggable embedding generators
│   └── evaluation/   # RAG citation accuracy & prompt-injection test suites
├── database/
│   ├── prisma/       # Prisma schema, migrations, seed scripts
│   ├── migrations/   # SQL migration mirrors & pgvector setup
│   └── seeds/        # Clearly labeled development & demo seed datasets
├── infrastructure/
│   ├── docker/       # Dockerfiles for web, api, ai-service, worker
│   └── deployment/   # Staging/production compose, nginx/reverse proxy, backup scripts
├── tests/            # Cross-app E2E (Playwright), security, and integration suites
└── docs/             # Architecture, PRD, Threat Model, Guides, Status
```

---

## 3. Core Communication Flows

### 3.1 Authentication & Tenant Context
1. `apps/web` sends credentials or OAuth code to `apps/api` (`/api/v1/auth/*`).
2. `apps/api` validates password (`argon2` / `bcrypt`), verifies TOTP if 2FA enabled, issues short-lived JWT access token + rotating refresh token stored hashed in `Session` table.
3. Every protected API request passes through `JwtAuthGuard` -> `TenantGuard` -> `RolesGuard` / `PermissionsGuard`, scoping all queries by `organizationId` verified from membership records (never trusting client-supplied tenant IDs without membership check).

### 3.2 Asynchronous Ingestion & Document Processing
1. Authorized source sync or user upload writes raw file to private S3 bucket and creates a `TenderDocument` or `Document` record (`status: PENDING`).
2. `apps/api` enqueues a BullMQ job on Redis (`document-processing` or `tender-ingestion`).
3. `apps/worker` picks up the job, downloads the object via internal signed/stream access, calls `apps/ai-service` (`X-Internal-Service-Token` authenticated), persists extracted sections, tables, requirements, embeddings (`pgvector`), and updates status (`PROCESSED` / `FAILED`).
4. WebSocket gateway (`apps/api`) emits real-time job/notification updates to connected clients.

### 3.3 Request-Response RAG & Eligibility
1. User asks a question or triggers eligibility analysis in `apps/web`.
2. `apps/api` checks subscription quota & tenant document permissions, logs usage intent, and forwards scoped context (`documentIds`, `organizationId`, `businessProfile`) to `apps/ai-service`.
3. `apps/ai-service` performs vector similarity + metadata-filtered retrieval from `pgvector`, enforces untrusted-data framing, generates JSON-schema-validated output with exact page/section citations, and returns to `apps/api` for persistence (`AIConversation`, `AIMessage`, `EligibilityAssessment`, `AIUsageLog`).

---

## 4. Data & Environment Isolation
- **Development:** Docker Compose runs PostgreSQL (pgvector), Redis, MinIO (S3-compatible), `api`, `worker`, `ai-service`, and `web`. Clearly labeled demo data (`isDemo = true`) can be seeded on demand.
- **Staging / Production:** Managed PostgreSQL with pgvector, managed Redis, private S3 bucket, Vercel or containerized `web`, containerized `api`/`worker`/`ai-service` behind TLS termination.
