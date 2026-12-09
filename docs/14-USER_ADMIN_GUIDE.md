# TenderIQ — User, Consultant & Administrator Guide

## 1. Business User Workflow
1. **Register & Onboard:** Create an account at `/register`, then complete `/onboarding` (Business Name, Industry, Turnover, Certifications, Preferred States/Categories). Sensitive GST/PAN/Udyam numbers are optional until needed.
2. **Discover Tenders:** Use `/tenders` to filter by keyword, category, state, EMD, and deadline. Open any tender to view official source URLs, synchronization timestamps, and `Not Disclosed` fields.
3. **Import Official NITs:** Use `/ingestion` to manually enter tenders, paste authorized CSV exports, or upload NIT PDFs/DOCX/XLSX documents.
4. **AI Analysis & Eligibility:** Click **Analyze with AI** and **Check Eligibility** on a tender detail page, or chat in `/assistant` for page-cited Q&A. Always verify results against the official tender document.
5. **Execute Bid:** Click **Add to Bid Workspace** -> manage Kanban stages, generate a clause-linked compliance checklist, model costs in `/calculator`, draft proposals with human review approval, and store certificates in `/vault`.

## 2. Administrator Operations (`/admin`)
- Requires `PLATFORM_ADMIN` or `SUPER_ADMIN` role.
- Manage users, verify business/consultant profiles (`SELF_DECLARED` -> `VERIFIED`), toggle feature flags, monitor ingestion sync logs and AI token usage, and inspect immutable `AuditLog` entries.

## 3. Demo Accounts (Development Seed)
- **Bidder Organization Admin:** `bidder@tenderiq.demo` / `TenderIQ@2026!`
- **Platform Super Admin:** `admin@tenderiq.demo` / `TenderIQ@2026!`
- **Tender Consultant:** `consultant@tenderiq.demo` / `TenderIQ@2026!`
