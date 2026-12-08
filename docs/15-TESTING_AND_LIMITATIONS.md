# TenderIQ — Testing, Troubleshooting & Known Limitations

## 1. Automated Test Suites (Verified Passing)
- **Shared Packages & Integrations (`node --test`, 14 tests across 6 suites):**
  - `packages/utils/test/utils.test.mjs` (4 tests)
  - `packages/validation/test/validation.test.mjs` (3 tests)
  - `packages/config/test/config.test.mjs` (2 tests)
  - `integrations/procurement-sources/test/csv.test.mjs` (1 test)
  - `integrations/payments/test/payments.test.mjs` (2 tests)
  - `integrations/storage/test/storage.test.mjs` (2 tests)
- **API Unit & Security Tests (`apps/api/test/`, 10 suites, 30 tests):**
  - `core-domain.spec.ts`, `security-and-eligibility.spec.ts`, `crypto-util.spec.ts`, `rbac-guards.spec.ts`, `auth-service.spec.ts`, `tenders-service.spec.ts`, `ingestion-service.spec.ts`, `bids-service.spec.ts`, `vault-signed-urls.spec.ts`, `billing-webhooks.spec.ts`.
- **AI Service Pytest Suite (`apps/ai-service/tests/`, 11 tests) & Offline RAG Eval (`ml/evaluation/run_eval.py`, 2/2):**
  - `test_ai_service.py`, `test_extraction_formats.py`, `test_classification_and_diff.py`, `test_embeddings_similarity.py`.
- **One-Command Verification:** Run `.\scripts\verify-all.ps1` to execute Prisma validation, workspace typecheck, package tests, API Jest, and FastAPI Pytest.

## 2. Troubleshooting
- **Node TLS error (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`) on Windows:** Export Windows root CA certs to a `.pem` file and set `NODE_EXTRA_CA_CERTS` / `npm_config_cafile`.
- **Port `5432` conflict on Windows:** Set `POSTGRES_HOST_PORT=5433` in `.env` (default local setup uses `5433`).
- **`next start` missing `prerender-manifest.json`:** Ensure `NODE_ENV=production` is set for `next build` and `next start` (handled automatically by `scripts/run-dev.ps1`).

## 3. Known Limitations & External Dependencies
1. **Government Portal APIs:** CPPP (`eprocure.gov.in`), GeM (`gem.gov.in`), IREPS (`ireps.gov.in`), and state portals (`tender.apeprocurement.gov.in`) do not provide open public REST APIs and enforce WAF/CAPTCHA controls. TenderIQ relies on manual NIT upload, CSV import, or licensed partner feeds (`PROCUREMENT_SOURCE_API_KEY`).
2. **External Credentials:** `AI_API_KEY` (defaults to deterministic `extractive` mode), `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` (defaults to `SANDBOX_MOCK`), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, and `SMTP_*` (console dev log) are optional placeholders in `.env.example`.
3. **OCR Binary Dependency:** Scanned image-only PDFs require `tesseract-ocr` on the AI service host (included in `infrastructure/docker/ai-service.Dockerfile`).
