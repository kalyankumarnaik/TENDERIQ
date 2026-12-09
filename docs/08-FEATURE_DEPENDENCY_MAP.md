# TenderIQ — Feature Dependency Map

```mermaid
flowchart TD
    F0["Monorepo + Postgres/pgvector + Redis + S3"] --> F1["Auth, RBAC & Tenant Isolation"]
    F1 --> F2["Business Onboarding & Profile"]
    F0 --> F3["Procurement Sources & Tender Ingestion"]
    F3 --> F4["Tender Search, Categories & Details"]
    F4 --> F5["Saved Tenders, Corrigenda & Alerts"]

    F3 --> F6["FastAPI AI Service: Extract, OCR, Classify"]
    F6 --> F7["pgvector Embeddings & RAG Pipeline"]
    F7 --> F8["AI Tender Summarizer & Requirement Extractor"]
    F2 --> F9["Explainable AI Eligibility Engine"]
    F8 --> F9
    F2 --> F10["Personalized Tender Recommendations"]
    F7 --> F10
    F7 --> F11["Conversational AI Assistant"]

    F1 --> F12["Secure Document Vault"]
    F4 --> F13["Bid Workspace (Kanban) & Tasks"]
    F8 --> F14["Compliance Checklist Generator"]
    F12 --> F14
    F13 --> F15["Smart Bid Calculator & BOQ"]
    F2 --> F16["AI Proposal Builder"]
    F8 --> F16
    F13 --> F16

    F13 --> F17["Team Collaboration & Approvals"]
    F13 --> F18["Procurement Calendar & Reminders"]
    F1 --> F19["Business Marketplace, Suppliers & RFQs"]
    F13 --> F20["Contract & Financial Management"]
    F4 --> F21["Historical Awards & BI Analytics"]

    F1 --> F22["Subscriptions & Razorpay Billing"]
    F1 --> F23["Consultant Marketplace & Learning Academy"]
    F1 --> F24["Developer API & Webhooks"]
    F1 --> F25["Admin Panel & Audit Console"]
```

## Critical Path Notes
1. **Tenant & Auth Foundation (`F1`)** gates every private feature (`F2`, `F12`–`F25`).
2. **Document Extraction & Chunking (`F6`–`F7`)** gates AI Summarization, Eligibility, Recommendations, and Assistant (`F8`–`F11`), plus automated Compliance Checklist generation (`F14`).
3. **Business Profile (`F2`)** must store structured turnover, experience, certifications, and registrations before Eligibility (`F9`) and Proposal Builder (`F16`) can run accurately without fabrication.
