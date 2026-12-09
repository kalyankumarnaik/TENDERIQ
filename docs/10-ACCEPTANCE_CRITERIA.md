# TenderIQ — Acceptance Criteria

## 1. MVP Acceptance Criteria (Phases 1–4 + Security/Ops)
1. **Authentication & Onboarding:** Users can register, verify email (dev log/SMTP), log in with JWT + refresh rotation, enable 2FA, and complete business onboarding without being forced to enter sensitive PAN/bank details upfront.
2. **Tenant Isolation:** Organization A cannot read, modify, search, or retrieve AI embeddings for Organization B's private bids, BOQs, proposals, or vault documents (verified by automated integration tests).
3. **Tender Ingestion & Provenance:** Tenders can be imported via authorized CSV/JSON import or manual NIT upload; every tender displays its source, official portal link, synchronization timestamp, and `Not Disclosed` for missing fields. Demo data is visibly badged.
4. **Discovery & Search:** Users can search by keyword, semantic query, state, category, value, EMD, and deadline filters, sort/paginate results, save tenders, and save searches.
5. **AI Document Analyzer & Citations:** Users can upload PDF/DOCX/XLSX/TXT/image documents; AI extracts requirements, dates, and summaries with page/section references, treats uploaded text as untrusted data, and fails gracefully if an external LLM is unconfigured.
6. **Eligibility Engine:** Compares tender requirements against the business profile, explicitly lists `EVIDENCE_MISSING` and `DOES_NOT_MEET` mandatory items without hiding them behind a high suitability score.
7. **Bid Workspace, Calculator, BOQ & Checklist:** Users can move bids across Kanban stages, calculate bids with margin/markup and sensitivity scenarios accurately, import/export BOQ spreadsheets, and persist clause-linked compliance checklists.
8. **Secure Document Vault:** Files upload to private S3/local encrypted storage with MIME/magic-byte validation and are served only via short-lived signed URLs.
9. **Reminders & Admin:** Deadline reminders trigger via BullMQ/notifications; administrators can manage users, categories, sources, and view audit logs.
10. **Developer Reproducibility:** Migrations, seeds, builds, and automated tests pass cleanly using documented commands.

---

## 2. Advanced Features Acceptance Criteria (Phases 5–7)
1. **Collaboration & Calendar:** Teams can invite members, assign tasks, approve proposals before submission readiness, and view/export explicit-timezone calendar events.
2. **Corrigendum Tracking:** Updating a tender creates a version snapshot and corrigendum diff record, notifying affected workspace owners and flagging impacted compliance items.
3. **Marketplace, RFQs & Suppliers:** Verified partners appear in directory filters; RFQs keep supplier quotes confidential from unauthorized parties; anti-collusion notice enforced.
4. **Contracts & Financials:** Awarded bids convert into contract workspaces tracking milestones, EMD refunds, invoices, and estimated vs. actual P&L without initiating automated bank transactions.
5. **Commercial Billing & Developer API:** Razorpay webhook signatures verify deterministically and process idempotently; plan entitlements gate usage; scoped API keys enforce quotas and revocation.
6. **Learning & Consultants:** Interactive quizzes persist scores/badges; consultants require explicit verification badges before appearing as verified.
