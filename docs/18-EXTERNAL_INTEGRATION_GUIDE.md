# TenderIQ — External Integration Guide

## 1. Authorized Procurement Data Feeds
- Implement `ProcurementSourceAdapter` in `integrations/procurement-sources/src/index.ts`.
- Configure `PROCUREMENT_SOURCE_API_KEY` or `OGD_API_KEY` in `.env` for licensed/open feeds.
- Portals without public APIs (`eprocure.gov.in`, `gem.gov.in`, `ireps.gov.in`) must use manual NIT uploads or authorized CSV exports (`database/seeds/sample-tenders-template.csv`).

## 2. Razorpay Billing (Sandbox / Live)
- Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
- Point Razorpay webhook notifications to `POST /api/v1/billing/webhooks/razorpay` (HMAC-SHA256 verified and idempotent).

## 3. LLM & Embedding Providers
- Configure `AI_PROVIDER` (`openai`, `gemini`, `anthropic`, `ollama`, or `extractive`), `AI_API_KEY`, and `AI_SERVICE_SECRET`.

## 4. Private S3 Storage & SMTP
- Set `STORAGE_DRIVER=s3` with `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, and `STORAGE_SECRET_KEY` (or leave `local` for dev).
- Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASSWORD` for outbound alerts.
