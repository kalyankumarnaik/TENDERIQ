# TenderIQ — API Documentation Summary

Full interactive OpenAPI/Swagger documentation is auto-generated at **`/api/docs`** when running `apps/api`.

## Base URL & Envelope
- **Prefix:** `/api/v1`
- **Success Envelope:** `{ "success": true, "data": ..., "meta": { "requestId": "...", "timestamp": "..." } }`
- **Error Envelope:** `{ "success": false, "error": { "code": "...", "message": "...", "details": ..., "requestId": "..." } }`

## Key Endpoint Groups
1. **Authentication (`/auth`):** `POST /register`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /verify-email`, `POST /forgot-password`, `POST /reset-password`, `GET /google/status`, `GET /me`, `GET /me/export`, `DELETE /me`, `POST /2fa/{setup,enable,disable}`, `GET/DELETE /sessions`.
2. **Organizations & Profile (`/organizations`):** `GET/POST /`, `GET/POST /current/profile`, `POST /current/certifications`, `POST /current/projects`, `GET/POST /current/members`, `PATCH /current/members/:memberId`.
3. **Dashboard (`/dashboard/summary`):** Real DB-backed KPIs, pipeline value, expiring docs, team activities.
4. **Tenders & Discovery (`/tenders`):** `GET /` (advanced search & filters), `GET /categories`, `GET /facets`, `GET /awards`, `GET /export/csv`, `POST /compare`, `GET /saved/list`, `POST/DELETE /:id/save`, `GET/POST/DELETE /searches/saved`, `GET /:idOrSlug`.
5. **Ingestion (`/ingestion`):** `GET /sources`, `POST /manual`, `POST /csv`, `POST /tenders/:tenderId/documents` (multipart), `POST /tenders/:tenderId/corrigenda`.
6. **AI & RAG (`/ai`):** `POST /tenders/:tenderId/analyze`, `POST /eligibility/check`, `GET /recommendations`, `GET/DELETE /conversations`, `POST /assistant/query`, `POST /messages/:id/feedback`.
7. **Bids, BOQ & Proposals (`/bids`):** `GET/POST /`, `GET /:id`, `PATCH /:id/stage`, `POST /:id/calculations`, `POST /:id/boq`, `POST /:id/boq/import`, `GET /:id/boq/export`, `POST /:id/checklist/generate`, `PATCH /compliance-items/:itemId`, `POST /:id/proposals`, `POST /proposals/:proposalId/review`, `POST /:id/tasks`, `POST /:id/comments`.
8. **Document Vault (`/vault`):** `GET /`, `POST /upload`, `GET /:id/signed-url`, `GET /download/:token`, `DELETE /:id`.
9. **Calendar & Notifications (`/calendar`, `/notifications`):** Event CRUD, `.ics` export, notification inbox, preferences, reminders.
10. **Marketplace, Supply Chain & Contracts (`/marketplace`, `/supply-chain`, `/contracts`, `/analytics`):** Business directory, partnerships, suppliers, RFQs, quotations, post-award contracts, financial ledger, BI analytics.
11. **Billing, Ecosystem, Developer & Admin (`/billing`, `/ecosystem`, `/developer`, `/admin`):** Subscription plans, Razorpay checkout & HMAC webhooks, Learning Academy quizzes, Consultant bookings, Scoped API keys, Platform Admin controls & audit logs.
