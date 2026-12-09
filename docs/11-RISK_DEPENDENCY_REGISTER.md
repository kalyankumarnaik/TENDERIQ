# TenderIQ — Risk & Dependency Register

| ID | Risk / Dependency | Likelihood | Impact | Mitigation & Fallback |
|---|---|---|---|---|
| **R-01** | **No open public REST APIs on Indian portals (CPPP, GeM, IREPS, State portals)** | High (Confirmed) | High | Modular `ProcurementSourceAdapter` architecture prioritizing manual NIT upload, CSV/JSON bulk import, official portal deep-links, and OGD/licensed partner adapters. Zero scraping/CAPTCHA bypassing. |
| **R-02** | **External LLM API keys / Razorpay / Google OAuth credentials absent in local/CI env** | High | Medium | Provider abstraction interfaces (`LLMProvider`, `PaymentProvider`, `StorageProvider`) with deterministic extractive AI fallback, sandbox/mock payment & OAuth test providers clearly labeled for dev/test. |
| **R-03** | **Local Docker daemon or PostgreSQL/Redis runtime differences on Windows** | Medium | Medium | Support both Docker Compose (`postgres:16-pgvector`, `redis:7`, `minio`) and local PostgreSQL 18 + local storage fallback; document exact setup steps. |
| **R-04** | **AI hallucinated citations or fabricated eligibility claims** | Medium | Critical | Strict JSON output validation, post-generation citation verification against retrieved chunk IDs/pages, mandatory `Not Disclosed` / `Evidence Missing` defaults, and human review gates. |
| **R-05** | **Cross-tenant data leakage in RAG or Document Vault** | Low | Critical | Mandatory `organizationId` predicate in SQL/pgvector queries, private S3 buckets with short-lived signed URLs, and automated tenant-isolation Supertest suite. |
| **R-06** | **Prompt injection inside uploaded tender PDFs** | Medium | High | Untrusted data XML/tag wrapping, hardened system prompt, strict output schema validation, and automated prompt-injection test cases. |
| **R-07** | **OCR / native binary dependencies (Tesseract, Poppler) missing on host** | Medium | Medium | Native Python `pypdf`/`pdfplumber`/`python-docx`/`openpyxl` primary extractors + graceful OCR fallback (`pytesseract` when installed, explicit status when unavailable) + full Dockerfile inclusion. |
