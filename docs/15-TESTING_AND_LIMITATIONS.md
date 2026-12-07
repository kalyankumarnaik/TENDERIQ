# TenderIQ — Testing, Troubleshooting & Known Limitations

## 1. Automated Test Suites
- **API Unit & Security Tests (`apps/api/test/`):**
  - `core-domain.spec.ts`: Smart Bid Calculator (margin & markup), Razorpay HMAC-SHA256 webhook signature verification, file magic-byte validation, CSV ingestion parsing & normalization.
  - `security-and-eligibility.spec.ts`: Cross-tenant `x-organization-id` isolation (`ForbiddenException`), unauthenticated request blocking (`UnauthorizedException`), `TenantGuard`, and explainable eligibility engine (confirming mandatory failures are never hidden by suitability scores).
- **AI Service Pytest Suite (`apps/ai-service/tests/test_ai_service.py`):**
  - `/health` readiness, internal token authentication enforcement (`401`), prompt-injection sanitization & detection, turnover extraction, and RAG citation grounding.

## 2. Troubleshooting
- **Node TLS error (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`) on Windows:** Export Windows root CA certs to a `.pem` file and set `NODE_EXTRA_CA_CERTS` / `npm_config_cafile`.
- **PostgreSQL / Redis offline:** Start via `docker compose up -d postgres redis minio` or configure `.env` `DATABASE_URL` / `REDIS_URL`.

## 3. Known Limitations & External Dependencies
1. **Government Portal APIs:** CPPP (`eprocure.gov.in`), GeM (`gem.gov.in`), IREPS (`ireps.gov.in`), and state portals (`tender.apeprocurement.gov.in`) do not provide open public REST APIs and enforce WAF/CAPTCHA controls. TenderIQ respects portal terms and relies on manual NIT upload, CSV import, or licensed partner feeds (`PROCUREMENT_SOURCE_API_KEY`).
2. **External Credentials Not Provisioned in Local Repo:** `AI_API_KEY` (defaults to deterministic `extractive` mode), `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` (defaults to `SANDBOX_MOCK` order mode), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, and `SMTP_*` (defaults to console dev log preview).
3. **OCR Binary Dependency:** Scanned image-only PDFs require `tesseract-ocr` installed on the AI service host (included in `infrastructure/docker/ai-service.Dockerfile`).
4. **Live DB E2E / Playwright:** Requires running PostgreSQL (`pgvector`) + Redis instances; local verification in this environment validated compilation, unit/security suites, and Python FastAPI tests.
