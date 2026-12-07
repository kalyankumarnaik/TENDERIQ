# TenderIQ — Security Threat Model

## 1. Scope & Assets Protected
- **Confidential Bid Data:** Bid calculations, BOQ unit rates, profit margins, draft proposals, internal comments, RFQ supplier quotes.
- **PII & Business Credentials:** User credentials, 2FA secrets, GST/PAN/Udyam numbers, financial statements, bank metadata.
- **Vault Documents:** Private organization PDFs/certificates stored in S3-compatible object storage.
- **AI & System Integrity:** LLM system prompts, vector embeddings, API keys, payment webhook integrity.

---

## 2. STRIDE Threat Analysis & Mitigations

| Threat Category | Concrete Attack Vector | Mitigation Implemented in TenderIQ |
|---|---|---|
| **Spoofing** | Stolen JWT, credential stuffing, session hijacking, forged Google OAuth | Argon2id password hashing, short-lived JWTs (15m), refresh token rotation with reuse detection (revokes family), optional TOTP 2FA, brute-force rate limiting, OAuth state/nonce verification. |
| **Tampering** | Modifying tender prices/BOQ across tenants, forging Razorpay webhooks, modifying official tender PDFs | Server-side `organizationId` enforcement on every mutation; HMAC-SHA256 verification on Razorpay webhooks + idempotency keys; immutable `TenderDocument` checksums (SHA-256) and `TenderVersion` history. |
| **Repudiation** | Denying proposal approval, admin verification, or bid price edits | Immutable `AuditLog` and `ActivityLog` capturing `actorId`, `organizationId`, `action`, `resourceId`, `ipAddress`, timestamp, and structured diff. |
| **Information Disclosure** | IDOR across organizations (`GET /bids/:id`), public S3 URLs, cross-tenant RAG retrieval, leaking competitor quotes | `TenantGuard` verifying membership for all tenant resources; private S3 buckets with 60s–300s pre-signed URLs; SQL-enforced `organizationId` predicate on pgvector queries; Marketplace messaging strictly isolated from `BidWorkspace` & `RFQ` tables. |
| **Denial of Service** | Giant PDF uploads, AI token exhaustion, expensive search queries, upload bombs | Multipart file size & MIME/magic-byte validation; Redis sliding-window rate limits; per-plan AI token quotas; BullMQ worker concurrency limits & timeouts; paginated API responses. |
| **Elevation of Privilege** | Member acting as Org Admin, User calling Admin routes, Prompt Injection in uploaded NITs | Fine-grained RBAC (`RolesGuard` + `PermissionsGuard`); step-up/2FA verification for `PLATFORM_ADMIN` / `SUPER_ADMIN`; untrusted-document delimiters + JSON schema validation + strict read-only tool boundaries for AI. |

---

## 3. Prohibited Practices & Hard Security Rules
- Never store banking passwords, net-banking OTPs, raw credit card details, or Digital Signature Certificate (DSC) private keys.
- Never expose `AI_API_KEY`, `JWT_*_SECRET`, `RAZORPAY_KEY_SECRET`, or S3 credentials to the Next.js client bundle.
- Never allow search engines to index private bid workspaces, vaults, RFQs, or financial pages (`X-Robots-Tag: noindex, nofollow` + `robots.txt` disallow rules).
- Always validate uploaded file magic bytes (not just file extensions) and sanitize rich-text/HTML outputs against XSS.
