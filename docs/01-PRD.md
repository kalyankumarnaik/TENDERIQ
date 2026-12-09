# TenderIQ — Product Requirements Document (PRD)

> **Status:** Approved Baseline (v1.0)  
> **Tagline:** Discover Opportunities. Bid Smarter.  
> **Disclaimer:** TenderIQ is an independent business assistance and procurement intelligence platform. It is not affiliated with, endorsed by, or an official portal of the Government of India or any State Government.

---

## 1. Executive Summary & Product Vision

TenderIQ is a full-stack, AI-assisted government tender discovery, procurement intelligence, and bid management SaaS platform designed initially for the Indian procurement ecosystem with multi-region extensibility.

Businesses—especially MSMEs, startups, contractors, IT providers, manufacturers, and consultants—face severe friction when discovering tenders across fragmented portals, decoding dense Notices Inviting Tenders (NITs) and RFPs, verifying eligibility, building compliant documentation, estimating project costs/BOQs, and coordinating internal and external teams.

TenderIQ unifies these workflows into a single tenant-isolated workspace while strictly separating **official source facts** from **AI-generated analysis** and **manually entered business records**.

---

## 2. Target Audience & Personas

| Persona | Primary Needs | Key Modules |
|---|---|---|
| **MSME / Startup Owner** | Fast discovery, clear eligibility checks, simple bid calculator | Search, AI Analyzer, Eligibility, Bid Calculator |
| **Bid Manager** | Pipeline tracking, task delegation, corrigendum alerts, compliance | Kanban Workspace, Checklist, Proposals, Calendar |
| **Finance Manager / CA** | Costing, BOQ rates, EMD/BG tracking, cash flow, P&L | Bid Calculator, BOQ, Financial Tracking |
| **Compliance Officer** | Document expiry, mandatory certificates, clause verification | Document Vault, Compliance Checklist, Approvals |
| **Procurement / Tender Consultant** | Multi-client advisory, reviews, paid consultations | Consultant Marketplace, Advisory Workspace |
| **Platform / Super Administrator** | Verification, ingestion health, moderation, billing, feature flags | Admin Console, Audit Logs, Ingestion Monitor |

---

## 3. Core Functional Scope

### 3.1 Public Portal & SEO Surface
- Public pages: Home, About Us, Tender Search, Latest Tenders, Categories, State/Department/Central/State-Govt/PSU views, Tender Details, Tender Results, AI Analyzer preview, Business Marketplace, Procurement Resources, Learning Center, Pricing, Enterprise Solutions, Blog, Contact, Help Center, Legal (Privacy, Terms, Cookies, Disclaimer), Login, Registration.
- Every tender page displays original source name, official portal URL, synchronization timestamp, and explicit unavailability markers (`Not Disclosed` / `Not Available`) rather than fabricated data.
- Demonstration records are clearly badged `DEMONSTRATION DATA`.

### 3.2 Authentication, RBAC & Tenant Isolation
- Roles: `GUEST`, `REGISTERED_BUSINESS`, `PREMIUM_BUSINESS`, `ORG_MEMBER`, `BID_MANAGER`, `FINANCE_MANAGER`, `COMPLIANCE_OFFICER`, `ORG_ADMIN`, `TENDER_CONSULTANT`, `PLATFORM_ADMIN`, `SUPER_ADMIN`.
- JWT access tokens + rotating refresh tokens (HTTP-only cookies / secure storage), Google OAuth 2.0, email verification, password reset, TOTP Two-Factor Authentication (2FA), session revocation, GDPR/DPDP data export & account deletion.
- Strict backend-enforced organization-level tenant isolation across bids, proposals, vaults, BOQs, and financials.

### 3.3 Business Onboarding & Profile Management
- Multi-step onboarding (sensitive financial/registration numbers optional until required).
- Structured company profile: GSTIN, PAN, Udyam, CIN/incorporation, contractor licenses, ISO/industry certifications, annual turnover history, completed projects, equipment, workforce, geographic coverage, authorized signatories, banking metadata (never passwords, OTPs, or DSC private keys).
- Explicit distinction between `SELF_DECLARED` and `VERIFIED` attributes.

### 3.4 Tender Ingestion & Intelligent Discovery
- Modular `ProcurementSourceAdapter` architecture supporting authorized APIs, licensed feeds, manual NIT/document upload, and CSV/JSON import.
- 13-stage pipeline: Retrieve -> Validate -> Normalize -> Extract Metadata -> Deduplicate -> Categorize -> Keywords -> Semantic Embeddings -> Update Detection -> Corrigenda Tracking -> Version History -> Search Index -> Notifications.
- Advanced search: keyword + pgvector semantic search, state/district/department/category/value/EMD/fee/dates/method/status/corrigendum filters, saved searches, CSV export.

### 3.5 AI Document Analyzer, Eligibility & Assistant (RAG)
- Upload PDF, DOCX, XLSX, TXT, scanned documents (OCR).
- Structured extraction with page/section citations: overview, scope, dates, financials, eligibility, technical specs, required certificates, payment terms, penalties, obligations, missing info.
- Prompt injection isolation: uploaded documents treated strictly as untrusted data.
- Explainable Eligibility Engine: evaluates each requirement (`MEETS`, `DOES_NOT_MEET`, `EVIDENCE_MISSING`, `REQUIRES_VERIFICATION`, `NOT_APPLICABLE`), never hides mandatory failures behind suitability scores.
- Streaming RAG Assistant with tender-scoped document grounding, citation verification, uncertainty disclosure, token quotas, and cost logging.

### 3.6 Bid Management, Costing, BOQ & Proposals
- Customizable Kanban Bid Workspace (17 default stages from Discovered to Awarded/Withdrawn) with tasks, comments, approvals, and deadlines.
- Smart Bid Calculator (margin vs. markup, direct/indirect costs, taxes, contingency, Conservative/Expected/Optimistic/Custom scenarios, sensitivity analysis).
- BOQ Management (XLSX/CSV import & export, material/labour/tax breakdown, version history, original template preservation).
- AI Proposal Builder (structured sections grounded strictly in verified company profile + tender requirements, rich editor, comments, mandatory human review gate, PDF/DOCX export).
- Compliance Checklist Generator linked to originating tender clauses.
- Secure Document Vault with expiry tracking, renewal alerts, private storage, and short-lived signed URLs.

### 3.7 Collaboration, Marketplace, Enterprise & Commercial Platform
- Team collaboration, corrigendum monitoring, interactive procurement calendar (explicit timezones + Google Calendar export/sync).
- Business Marketplace (verified partners, suppliers, subcontractors; anti-collusion safeguards separating marketplace chat from confidential bid pricing).
- RFQs & Supplier Management, Contract Management, Financial Tracking, Historical Award & BI Analytics.
- Tender Learning Academy (courses, quizzes, badges, glossary) & Consultant Marketplace (verified profiles, bookings, Razorpay payments).
- Subscription Plans (Free, Starter ₹499/mo, Professional ₹1,499/mo, Business ₹4,999/mo, Enterprise custom — configurable in DB), Razorpay checkout + signed idempotent webhooks, Developer API with scoped keys & webhooks, Administration Panel.

---

## 4. Non-Functional Requirements & Guardrails
- **Compliance & Ethics:** No automated unauthorized bid submission, no DSC private key storage, no CAPTCHA bypassing, no collusive bidding features, no fabricated tenders/citations/credentials.
- **Accessibility:** WCAG 2.2 AA compliance, keyboard navigation, reduced motion support.
- **Security:** OWASP ASVS alignment, encrypted sensitive fields, signed URLs, malware/MIME validation, strict tenant isolation, audit logs.
- **Performance:** SSR/SSG for public pages, Redis caching, BullMQ async pipelines, indexed PostgreSQL + pgvector queries.
