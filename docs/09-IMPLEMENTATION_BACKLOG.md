# TenderIQ — Prioritized Implementation Backlog

## Phase 1 — Foundation (P0)
- [P0] Initialize pnpm monorepo, shared packages (`types`, `validation`, `utils`, `config`, `ui`), Docker Compose (Postgres+pgvector, Redis, MinIO).
- [P0] Design & migrate full Prisma PostgreSQL schema + clearly labeled development seed script.
- [P0] NestJS API bootstrap: Swagger/OpenAPI, validation pipe, exception filter, request IDs, rate limiting, health check.
- [P0] Auth module: Register, Login, Logout, JWT + Refresh Token Rotation, Email Verification, Password Reset, Google OAuth, TOTP 2FA, Session Management, Account Export/Deletion.
- [P0] RBAC + Organization Tenant Isolation guards.
- [P0] Business Onboarding & Structured Profile CRUD (GST, PAN, Udyam, certifications, financials, projects) with `SELF_DECLARED` vs `VERIFIED` flags.
- [P0] Next.js App Router web app: Design tokens, Light/Dark theme, Landing page, Public pages shell, Auth flows, Onboarding wizard, Personalized Dashboard calculated from DB.

## Phase 2 — Tender Discovery & Ingestion (P0)
- [P0] `ProcurementSourceAdapter` framework + Manual Upload + CSV/JSON import + Authorized API / OGD adapter stubs.
- [P0] 13-stage Tender Ingestion & BullMQ worker pipeline (deduplication, version history, corrigenda detection, categorization).
- [P0] Tender Search API & UI: Keyword, category hierarchy, state/district, value/EMD/fee/date filters, sorting, pagination, saved searches, CSV export.
- [P0] Tender Details page with official source provenance, `Not Disclosed` handling, save/share/workspace actions, and SEO metadata.
- [P0] In-app & email notifications + saved search / deadline alerts.

## Phase 3 — Artificial Intelligence & RAG (P0)
- [P0] Python FastAPI AI service (`apps/ai-service`) with internal token auth.
- [P0] Multi-format document extraction (PDF, DOCX, XLSX, TXT, OCR fallback) preserving page & section metadata.
- [P0] pgvector chunking & embedding generation (`sentence-transformers` / pluggable provider).
- [P0] AI Tender Summarizer & Requirement Extractor with strict JSON schemas, prompt-injection defense, and citation verification.
- [P0] Explainable Eligibility Assessment engine comparing `TenderRequirement` vs `BusinessProfile` without hiding mandatory failures.
- [P0] Personalized Semantic + Deterministic Tender Recommendation engine.
- [P0] Streaming RAG AI Tender Assistant with conversation history, citations, quotas, and cost logging.

## Phase 4 — Bid Management & Document Vault (P0)
- [P0] Bid Workspace Kanban board (17 customizable stages, drag-and-drop, tasks, comments, notes).
- [P0] Compliance Checklist Generator linked to tender clauses and vault evidence.
- [P0] Smart Bid Calculator (margin vs markup, Conservative/Expected/Optimistic/Custom scenarios, sensitivity analysis).
- [P0] BOQ Management (XLSX/CSV import, line items, material/labour/tax calculation, version history, XLSX export).
- [P0] AI Proposal Builder (grounded in verified profile, rich editor, version history, comments, mandatory human approval gate, PDF/DOCX export).
- [P0] Secure Document Vault (folders, categories, expiry tracking, private S3 storage, signed URLs, audit log).

## Phase 5 — Collaboration & Monitoring (P1)
- [P1] Organization Team Invitations, Role Management, Approvals, Activity Logs.
- [P1] Corrigendum Tracker & diff viewer (impact alerts + reopening affected compliance tasks).
- [P1] Interactive Procurement Calendar (month/week/list, explicit timezones, ICS export, Google Calendar link).
- [P1] Business Marketplace (verified partners/suppliers, filters, partnership requests, anti-collusion isolated messaging).

## Phase 6 — Enterprise Operations (P1)
- [P1] Supplier Management (catalogs, price history, delivery performance, ratings, dispute support).
- [P1] Private RFQ Management & Supplier Quotation comparison.
- [P1] Contract Management (milestones, deliverables, variation orders, extensions, completion).
- [P1] Financial Tracking (EMD, BG metadata, tender fees, budgets, invoices, receivables, P&L export).
- [P1] Historical Award Intelligence & Business Intelligence Analytics (Recharts + CSV/PDF reports).

## Phase 7 — Commercial Platform & Administration (P1)
- [P1] Configurable Subscription Plans (Free, Starter, Professional, Business, Enterprise) + Razorpay checkout, signed idempotent webhooks, invoices, usage entitlements.
- [P1] Tender Learning Academy (courses, lessons, quizzes, badges, glossary).
- [P1] Consultant Marketplace (verified profiles, booking, cancellation, reviews, payments).
- [P1] Developer API Platform (scoped API keys, rotation/revocation, quotas, webhook subscriptions, docs).
- [P1] Administration Panel (users, orgs, verifications, sources, categories, ingestion monitor, moderation, AI/API telemetry, feature flags, audit logs).

## Phase 8 — Production Validation (P0)
- [P0] Comprehensive Jest, Supertest, Pytest, and Playwright test execution (auth, tenant isolation, security, financial math, RAG citations, prompt injection, E2E).
- [P0] Remaining operational documentation (Deployment, Backup/Recovery, User/Admin Guides, API Reference, Known Limitations).
- [P0] GitHub Actions CI/CD workflows & production Dockerfiles verification.
