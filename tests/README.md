# TenderIQ Cross-App & End-to-End Tests

- Backend Unit & Security Suites: `apps/api/test/*.spec.ts` (`pnpm --filter "@tenderiq/api" test`)
- AI Microservice Pytest Suite: `apps/ai-service/tests/test_ai_service.py` (`pytest`)
- Playwright E2E Smoke Suite: `tests/e2e-smoke.spec.ts` (requires running `postgres`, `redis`, `ai-service`, `api`, and `web`)
