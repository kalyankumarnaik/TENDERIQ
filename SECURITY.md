# TenderIQ Security Policy

## Architectural Safeguards
- **Tenant Isolation:** Organization-scoped resources enforce membership checks via `JwtAuthGuard` and `TenantGuard` on the backend.
- **Private Document Vault:** Vault files are stored in private storage with file magic-byte verification and served via short-lived HMAC/S3 signed URLs.
- **Prompt Injection Defense:** Uploaded tender documents are sanitized and framed as untrusted data before LLM/RAG processing.
- **Credential Hygiene:** TenderIQ never requests, accepts, or stores banking passwords, net-banking OTPs, raw payment card numbers, or Digital Signature Certificate (DSC) private keys.

## Reporting a Vulnerability
Please report security issues privately to the repository maintainers rather than opening public issues with exploit payloads.
