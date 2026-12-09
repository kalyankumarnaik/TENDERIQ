# TenderIQ — Privacy & Indian Data Protection (DPDP) Alignment

- **Data Minimization:** Sensitive statutory and financial details (PAN, GSTIN, turnover, vault documents) are optional during registration and collected only when needed for eligibility or bid workflows.
- **Tenant Isolation:** Organization data is partitioned by `organizationId` and enforced server-side in `JwtAuthGuard`, `TenantGuard`, and `DocumentChunk` SQL queries.
- **Data Subject Rights:** Users can export their stored personal and organizational records via `GET /api/v1/auth/me/export` and deactivate/delete accounts via `DELETE /api/v1/auth/me` from `/settings`.
- **Vault Security:** Uploaded files are validated by magic bytes, stored privately, and accessed solely via short-lived signed URLs.
