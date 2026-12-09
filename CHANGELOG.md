# Changelog

## [1.0.0] - 2026-12-08
### Added
- Full-stack TenderIQ monorepo (`apps/web`, `apps/api`, `apps/worker`, `apps/ai-service`, `packages/*`, `integrations/*`, `database/`).
- Auth with Argon2id, JWT access + rotating refresh tokens, TOTP 2FA, RBAC, and tenant isolation.
- Tender discovery, CSV/manual ingestion, version history, and corrigenda tracking.
- FastAPI AI/RAG service with prompt-injection sanitization, embeddings, explainable eligibility, and citation-verified Q&A.
- Bid workspace Kanban, Smart Bid Calculator, BOQ XLSX import/export, proposal review gate, and private Document Vault.
- Marketplace, suppliers, RFQs, contracts, financial ledger, BI analytics, Razorpay billing webhooks, developer API keys, and admin console.
- Automated test suites (Jest, Node `node:test`, Pytest), Dockerfiles, Nginx/Prometheus configs, and GitHub Actions CI.
